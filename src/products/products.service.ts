import { HttpStatus, Injectable } from '@nestjs/common';

import {
  PRODUCT_IMAGE_ALLOWED_MIME_TYPES,
  PRODUCT_IMAGE_MAX_BYTES,
  PRODUCT_IMAGE_MAX_COUNT,
  PRODUCT_IMAGE_MIN_COUNT,
} from './product-upload.config';
import {
  ProductDetailPayload,
  ProductSummaryPayload,
  toProductDetail,
  toProductSummary,
} from './product.mapper';
import { ProductInputDto } from './dto/create-product.dto';
import {
  DEFAULT_PAGE_SIZE,
  ListProductsQueryDto,
  MyProductsQueryDto,
  type ProductSort,
} from './dto/product-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { ErrorCode } from '../common/constants/error-codes';
import { AppException } from '../common/exceptions/app.exception';
import type { UploadedFile } from '../common/types/http';
import { detectImageMimeType } from '../common/utils/image-signature.util';
import { isRecordNotFoundError } from '../common/utils/prisma-error.util';
import { escapeLikePattern } from '../common/utils/query.util';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** `owner` is needed by both payload shapes: the seller block and `isOwner`. */
const ownerSelect = {
  select: { id: true, fullName: true, profileImageUrl: true, city: true },
} satisfies { select: Prisma.UserSelect };

/** Catalog and "My products" cards only need the cover photo. */
const summaryInclude = {
  images: { orderBy: { sortOrder: 'asc' }, take: 1 },
  evaluation: true,
  owner: ownerSelect,
} satisfies Prisma.ProductInclude;

const detailInclude = {
  images: { orderBy: { sortOrder: 'asc' } },
  evaluation: true,
  owner: ownerSelect,
} satisfies Prisma.ProductInclude;

/**
 * The catalog sort allowlist (F-16). `recommended` has no ranking signal yet
 * (OQ-36), so it resolves to the same newest-first order as `newest`.
 *
 * `id` is the tiebreaker: two rows created in the same millisecond would
 * otherwise come back in an arbitrary order, which can repeat or skip a row
 * between pages.
 *
 * Discovery only. `listMine` keeps its historical `createdAt desc` ordering on
 * purpose: "My products" is a separate use case and is deliberately frozen.
 */
const SORT_ORDER: Record<ProductSort, Prisma.ProductOrderByWithRelationInput[]> = {
  recommended: [{ createdAt: 'desc' }, { id: 'desc' }],
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
};

interface ImageUpload {
  url: string;
  publicId: string;
  mimeType: string;
  sizeBytes: number;
  sortOrder: number;
}

/** The 17 writable columns; ownership and images are handled separately. */
type ProductAttributes = Omit<Prisma.ProductUncheckedCreateInput, 'ownerId' | 'images'>;

export interface PaginatedProducts {
  data: ProductSummaryPayload[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    appliedFilters: Record<string, unknown>;
  };
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async create(
    ownerId: string,
    input: ProductInputDto,
    files: UploadedFile[] | undefined,
  ): Promise<ProductDetailPayload> {
    const inspected = this.inspectImages(files);

    // Photos are uploaded before the row exists: a product must never be
    // created without the image the Add Product screen requires, and an orphan
    // asset is cheaper to clean up than a product with a broken cover.
    const uploads: ImageUpload[] = [];
    try {
      for (const [index, image] of inspected.entries()) {
        const stored = await this.cloudinary.uploadProductImage(image.file.buffer, ownerId, index);
        uploads.push({
          url: stored.url,
          publicId: stored.publicId,
          mimeType: image.mimeType,
          sizeBytes: image.file.size,
          sortOrder: index,
        });
      }

      const product = await this.prisma.product.create({
        data: {
          ownerId,
          ...this.attributesFromInput(input),
          images: {
            create: uploads.map((upload) => ({
              url: upload.url,
              publicId: upload.publicId,
              mimeType: upload.mimeType,
              sizeBytes: upload.sizeBytes,
              sortOrder: upload.sortOrder,
            })),
          },
        },
        include: detailInclude,
      });

      return toProductDetail(product, ownerId);
    } catch (error) {
      await this.discardUploads(uploads);
      throw error;
    }
  }

  async listForCatalog(
    query: ListProductsQueryDto,
    viewerId: string,
  ): Promise<PaginatedProducts> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const where = this.catalogWhere(query);

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        include: summaryInclude,
        orderBy: SORT_ORDER[query.sort ?? 'recommended'],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: rows.map((row) => toProductSummary(row, viewerId)),
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        appliedFilters: {
          q: query.q ?? null,
          category: query.category ?? [],
          type: query.type ?? [],
          size: query.size ?? [],
          brand: query.brand ?? [],
          condition: query.condition ?? [],
          sort: query.sort ?? 'recommended',
        },
      },
    };
  }

  async listMine(ownerId: string, query: MyProductsQueryDto): Promise<PaginatedProducts> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const where: Prisma.ProductWhereInput = { ownerId };

    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { brand: { contains: query.q, mode: 'insensitive' } },
        { type: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        include: summaryInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: rows.map((row) => toProductSummary(row, ownerId)),
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        appliedFilters: { q: query.q ?? null, sort: query.sort ?? 'newest' },
      },
    };
  }

  /** Catalog detail: readable by any member, with `isOwner` telling the UI which actions to show. */
  async findById(id: string, viewerId: string): Promise<ProductDetailPayload> {
    const product = await this.prisma.product.findUnique({ where: { id }, include: detailInclude });
    if (!product) {
      throw this.notFound();
    }
    return toProductDetail(product, viewerId);
  }

  /**
   * Ownership gate for update, delete, predict and save-evaluation.
   *
   * A product that exists but belongs to somebody else is answered with 403,
   * never 404: the id came from a catalog the caller can read, so hiding
   * existence would only confuse the UI without adding any privacy.
   */
  async requireOwned(id: string, ownerId: string): Promise<Prisma.ProductGetPayload<{ include: typeof detailInclude }>> {
    const product = await this.prisma.product.findUnique({ where: { id }, include: detailInclude });
    if (!product) {
      throw this.notFound();
    }
    if (product.ownerId !== ownerId) {
      throw new AppException(
        ErrorCode.FORBIDDEN,
        'Only the owner can change or evaluate this product.',
        HttpStatus.FORBIDDEN,
      );
    }
    return product;
  }

  async update(id: string, ownerId: string, changes: UpdateProductDto): Promise<ProductDetailPayload> {
    await this.requireOwned(id, ownerId);
    const data = this.attributesFromUpdate(changes);

    try {
      const product = await this.prisma.product.update({
        where: { id },
        data,
        include: detailInclude,
      });
      return toProductDetail(product, ownerId);
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        throw this.notFound();
      }
      throw error;
    }
  }

  async remove(id: string, ownerId: string): Promise<void> {
    const product = await this.requireOwned(id, ownerId);

    try {
      await this.prisma.product.delete({ where: { id } });
    } catch (error) {
      if (isRecordNotFoundError(error)) {
        throw this.notFound();
      }
      throw error;
    }

    // The rows are gone (cascaded); the assets are best effort, because a
    // failed Cloudinary call must not make the product undeletable.
    await Promise.allSettled(
      product.images.map((image) => this.cloudinary.deleteImage(image.publicId)),
    );
  }

  private catalogWhere(query: ListProductsQueryDto): Prisma.ProductWhereInput {
    const where: Prisma.ProductWhereInput = {};

    if (query.q) {
      const term = escapeLikePattern(query.q);
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { brand: { contains: term, mode: 'insensitive' } },
        { type: { contains: term, mode: 'insensitive' } },
        { material: { contains: term, mode: 'insensitive' } },
      ];
    }
    if (query.category?.length) {
      where.category = { in: query.category };
    }
    if (query.type?.length) {
      where.type = { in: query.type };
    }
    if (query.size?.length) {
      where.size = { in: query.size };
    }
    if (query.brand?.length) {
      where.brand = { in: query.brand };
    }
    if (query.condition?.length) {
      where.condition = { in: query.condition };
    }

    return where;
  }

  private attributesFromInput(input: ProductInputDto): ProductAttributes {
    return {
      name: input.name,
      category: input.category,
      brand: input.brand,
      type: input.type,
      size: input.size,
      season: input.season,
      material: input.material,
      colors: input.colors,
      cut: input.cut,
      pattern: input.pattern,
      trend: input.trend,
      styleHoles: input.styleHoles,
      condition: input.condition,
      stains: input.stains,
      smell: input.smell,
      pilling: input.pilling,
      holes: input.holes,
    };
  }

  /**
   * PATCH semantics: only the keys that were sent are written. `null` is
   * rejected for every attribute because the 16 inputs are non-nullable; a
   * client that wants to change a value has to send a vocabulary value.
   */
  private attributesFromUpdate(changes: UpdateProductDto): Prisma.ProductUpdateInput {
    const data: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(changes)) {
      if (value === null) {
        throw new AppException(
          ErrorCode.VALIDATION_FAILED,
          'Request validation failed.',
          HttpStatus.BAD_REQUEST,
          [{ field: key, message: `${key} cannot be null` }],
        );
      }
      if (value !== undefined) {
        data[key] = value;
      }
    }

    if (Object.keys(data).length === 0) {
      throw new AppException(
        ErrorCode.VALIDATION_FAILED,
        'Request validation failed.',
        HttpStatus.BAD_REQUEST,
        [{ field: 'body', message: 'provide at least one attribute to update' }],
      );
    }

    return data as Prisma.ProductUpdateInput;
  }

  /**
   * Validates the uploaded photos before anything leaves the process. Multer
   * has already applied the MIME filter and the transport size ceiling; this
   * pass is the authoritative one (magic bytes, business count).
   */
  private inspectImages(
    files: UploadedFile[] | undefined,
  ): Array<{ file: UploadedFile; mimeType: string }> {
    const list = files ?? [];

    if (list.length < PRODUCT_IMAGE_MIN_COUNT) {
      throw new AppException(
        ErrorCode.PRODUCT_IMAGE_REQUIRED,
        'Add at least one product photo (JPG, PNG or WebP).',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (list.length > PRODUCT_IMAGE_MAX_COUNT) {
      throw new AppException(
        ErrorCode.IMAGE_LIMIT_REACHED,
        `You can add at most ${PRODUCT_IMAGE_MAX_COUNT} photos per product.`,
        HttpStatus.BAD_REQUEST,
      );
    }

    return list.map((file) => {
      if (file.size > PRODUCT_IMAGE_MAX_BYTES) {
        throw new AppException(
          ErrorCode.FILE_TOO_LARGE,
          'The uploaded file exceeds the maximum allowed size.',
          HttpStatus.PAYLOAD_TOO_LARGE,
        );
      }

      const mimeType = detectImageMimeType(file.buffer);
      if (!mimeType || !PRODUCT_IMAGE_ALLOWED_MIME_TYPES.includes(mimeType)) {
        throw new AppException(
          ErrorCode.UNSUPPORTED_MEDIA_TYPE,
          'Only JPG, PNG or WebP images are accepted.',
          HttpStatus.UNSUPPORTED_MEDIA_TYPE,
        );
      }

      return { file, mimeType };
    });
  }

  private async discardUploads(uploads: ImageUpload[]): Promise<void> {
    await Promise.allSettled(uploads.map((upload) => this.cloudinary.deleteImage(upload.publicId)));
  }

  private notFound(): AppException {
    return new AppException(
      ErrorCode.PRODUCT_NOT_FOUND,
      'The product was not found.',
      HttpStatus.NOT_FOUND,
    );
  }
}
