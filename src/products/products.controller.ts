import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { UploadedFile } from '../common/types/http';
import { CreateProductDto, PRODUCT_INPUT_EXAMPLE } from './dto/create-product.dto';
import { ListProductsQueryDto } from './dto/product-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import {
  PRODUCT_IMAGE_MAX_COUNT,
  productImagesUploadOptions,
} from './product-upload.config';
import { ProductsService } from './products.service';

const productIdParam = {
  name: 'id',
  format: 'uuid',
  description: 'Product id.',
};

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({
    summary: 'Browse the catalog',
    description:
      'Every filter is optional and repeatable (`?category=Ladies&category=Men` or `?category=Ladies,Men`). ' +
      '`recommended` and `newest` share the same order until a ranking signal exists.',
  })
  @ApiOkResponse({
    description: 'Page of product cards',
    schema: {
      example: {
        data: [
          {
            id: '3f1b6c1e-6f2f-4a4e-9d0e-1f2a3b4c5d6e',
            name: 'Vintage denim jacket',
            coverImageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/products/jacket.jpg',
            imageCount: 3,
            attributes: PRODUCT_INPUT_EXAMPLE,
            seller: {
              id: 'a1b2c3d4-1111-4222-8333-9444a555b666',
              fullName: 'Nour Ahmed',
              displayName: 'Nour A.',
              profileImageUrl: null,
              city: 'Cairo',
            },
            isOwner: false,
            latestEvaluation: {
              priceCategory: 'FROM_50_TO_100',
              priceCategoryLabel: '50–100',
              usageOutcome: 'REUSE',
              usageOutcomeLabel: 'Reuse',
              evaluatedAt: '2026-12-07T09:12:44.000Z',
              isStale: false,
            },
            createdAt: '2026-12-07T08:40:00.000Z',
            updatedAt: '2026-12-07T08:40:00.000Z',
          },
        ],
        meta: {
          page: 1,
          pageSize: 12,
          total: 1,
          totalPages: 1,
          appliedFilters: {
            q: null,
            category: ['Ladies'],
            type: [],
            size: [],
            brand: [],
            condition: [],
            sort: 'recommended',
          },
        },
      },
    },
  })
  @ApiBadRequestResponse({ description: 'An unknown facet value was requested' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async list(@CurrentUser('id') userId: string, @Query() query: ListProductsQueryDto) {
    return this.productsService.listForCatalog(query, userId);
  }

  @Post()
  @UseInterceptors(
    FileFieldsInterceptor([{ name: 'images', maxCount: 10 }], productImagesUploadOptions),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Create a product (Add Product, steps 1-3)',
    description:
      'Send one JSON part named `payload` holding the listing name and the 16 model inputs, plus ' +
      `1-${PRODUCT_IMAGE_MAX_COUNT} photos in the repeated part \`images\`.`,
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['payload', 'images'],
      properties: {
        payload: {
          type: 'string',
          description: 'JSON encoded ProductInputDto.',
          example: JSON.stringify(PRODUCT_INPUT_EXAMPLE, null, 2),
        },
        images: {
          type: 'array',
          items: { type: 'string', format: 'binary' },
          description: 'JPG, PNG or WebP, up to 10 MB each.',
        },
      },
    },
  })
  @ApiCreatedResponse({ description: 'The created product, including attributes and images' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED, PRODUCT_IMAGE_REQUIRED or IMAGE_LIMIT_REACHED' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'The payload tried to set a field it may not set' })
  async create(
    @CurrentUser('id') userId: string,
    @Body() body: CreateProductDto,
    @UploadedFiles() files: { images?: UploadedFile[] } | undefined,
  ) {
    return this.productsService.create(userId, body.payload, files?.images);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Product detail' })
  @ApiParam(productIdParam)
  @ApiOkResponse({ description: 'Attributes for the review screen plus the listing photos' })
  @ApiNotFoundResponse({ description: 'PRODUCT_NOT_FOUND' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async detail(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.findById(id, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update product attributes (Edit Product)' })
  @ApiParam(productIdParam)
  @ApiOkResponse({ description: 'The updated product' })
  @ApiBadRequestResponse({ description: 'VALIDATION_FAILED, including an empty or null value' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN - the caller is not the owner' })
  @ApiNotFoundResponse({ description: 'PRODUCT_NOT_FOUND' })
  async update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() changes: UpdateProductDto,
  ) {
    return this.productsService.update(id, userId, changes);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a product',
    description: 'Cascades to the images, the saved evaluation and the Cloudinary assets.',
  })
  @ApiParam(productIdParam)
  @ApiForbiddenResponse({ description: 'FORBIDDEN - the caller is not the owner' })
  @ApiNotFoundResponse({ description: 'PRODUCT_NOT_FOUND' })
  async remove(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.productsService.remove(id, userId);
  }
}
