import { HttpStatus, Injectable } from '@nestjs/common';

import {
  EvaluationDetailPayload,
  EvaluationHistoryItem,
  toEvaluationDetail,
  toEvaluationHistoryItem,
} from './evaluation.mapper';
import {
  EVALUATION_PAGE_SIZE,
  ListEvaluationsQueryDto,
} from './dto/list-evaluations.query';
import { MachineLearningService } from './machine-learning.service';
import { toMlRequest } from './product-to-ml.mapper';
import { ErrorCode } from '../common/constants/error-codes';
import { AppException } from '../common/exceptions/app.exception';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toModelInputs } from '../products/product.mapper';
import { ProductsService } from '../products/products.service';

/** The history card needs the cover photo; the detail screen needs all 16 labels. */
const evaluationInclude = {
  product: { include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } } },
} satisfies Prisma.EvaluationInclude;

export interface PaginatedEvaluations {
  data: EvaluationHistoryItem[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    appliedFilters: Record<string, unknown>;
  };
}

@Injectable()
export class EvaluationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
    private readonly machineLearning: MachineLearningService,
  ) {}

  /**
   * "Save Evaluation".
   *
   * The two models are called again here rather than trusting the labels the
   * client saw a moment ago: the product may have been edited between the
   * prediction screens and the save, and a stored result that pairs new
   * attributes with old labels would be indefensible in the history or the
   * dashboard counts. Re-running costs one round trip and guarantees the
   * snapshot and the labels describe the same garment.
   */
  async save(productId: string, ownerId: string): Promise<EvaluationDetailPayload> {
    const product = await this.products.requireOwned(productId, ownerId);
    const { price, usage } = await this.machineLearning.predictBoth(toMlRequest(product));
    const attributeSnapshot = toModelInputs(product) as unknown as Prisma.InputJsonValue;

    const saved = await this.prisma.evaluation.upsert({
      where: { productId },
      create: {
        productId,
        userId: ownerId,
        priceCategory: price.priceCategory,
        usageOutcome: usage.usageOutcome,
        attributeSnapshot,
      },
      // One current evaluation per product: saving twice replaces it so the
      // dashboard arithmetic (F-11) never counts the same product twice.
      update: {
        userId: ownerId,
        priceCategory: price.priceCategory,
        usageOutcome: usage.usageOutcome,
        attributeSnapshot,
        evaluatedAt: new Date(),
      },
      include: evaluationInclude,
    });

    return toEvaluationDetail(saved);
  }

  async list(userId: string, query: ListEvaluationsQueryDto): Promise<PaginatedEvaluations> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? EVALUATION_PAGE_SIZE;
    const where: Prisma.EvaluationWhereInput = { userId };

    if (query.q) {
      where.product = { name: { contains: query.q, mode: 'insensitive' } };
    }
    if (query.priceCategory?.length) {
      where.priceCategory = { in: query.priceCategory };
    }
    if (query.usage?.length) {
      where.usageOutcome = { in: query.usage };
    }

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.evaluation.count({ where }),
      this.prisma.evaluation.findMany({
        where,
        include: evaluationInclude,
        orderBy: { evaluatedAt: query.sort === 'evaluated_asc' ? 'asc' : 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data: rows.map(toEvaluationHistoryItem),
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        appliedFilters: {
          q: query.q ?? null,
          priceCategory: query.priceCategory ?? [],
          usage: query.usage ?? [],
          sort: query.sort ?? 'evaluated_desc',
        },
      },
    };
  }

  /**
   * A saved evaluation is private to the member who saved it. Somebody else's
   * id is answered with the same 404 as an unknown id, so this endpoint cannot
   * be used to probe which products other members have evaluated.
   */
  async findOne(id: string, userId: string): Promise<EvaluationDetailPayload> {
    const evaluation = await this.prisma.evaluation.findUnique({
      where: { id },
      include: evaluationInclude,
    });

    if (!evaluation || evaluation.userId !== userId) {
      throw new AppException(
        ErrorCode.EVALUATION_NOT_FOUND,
        'The evaluation was not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    return toEvaluationDetail(evaluation);
  }
}
