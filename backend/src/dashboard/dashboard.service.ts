import { Injectable } from '@nestjs/common';

import {
  DashboardSummaryPayload,
  toPriceBreakdown,
  toRecentEvaluation,
  toRecentProduct,
  toTotals,
  toUsageBreakdown,
} from './dashboard.mapper';
import { PrismaService } from '../prisma/prisma.service';

/** SCR-05 shows exactly three rows in each "Recent ..." card. */
const RECENT_LIMIT = 3;

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The whole dashboard in one round trip: four aggregates and the two recents,
   * batched by `$transaction`.
   *
   * Every query is scoped by the caller's id. The dashboard never accepts a
   * user id from the client, so one member's numbers can never include another
   * member's products.
   *
   * `evaluatedProducts` is the count of the caller's evaluation rows, and the
   * invariant the screen promises — `sum(usageBreakdown) ===
   * sum(priceBreakdown) === evaluatedProducts` — holds because an evaluation
   * always carries one usage and one price category (both columns are
   * non-nullable, enforced by CHECK constraints as well).
   */
  async summary(userId: string): Promise<DashboardSummaryPayload> {
    const [products, evaluatedProducts, usageGroups, priceGroups, recentProducts, recentEvaluations] =
      await this.prisma.$transaction([
        this.prisma.product.count({ where: { ownerId: userId } }),
        this.prisma.evaluation.count({ where: { userId } }),
        this.prisma.evaluation.groupBy({
          by: ['usageOutcome'],
          where: { userId },
          // Grouping order is irrelevant to the payload (the mapper re-orders
          // by the catalogue), but Prisma requires it to type the aggregate.
          orderBy: { usageOutcome: 'asc' },
          _count: { _all: true },
        }),
        this.prisma.evaluation.groupBy({
          by: ['priceCategory'],
          where: { userId },
          orderBy: { priceCategory: 'asc' },
          _count: { _all: true },
        }),
        this.prisma.product.findMany({
          where: { ownerId: userId },
          // `id` is the tiebreaker: products saved in the same millisecond must
          // not shuffle between refreshes.
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: RECENT_LIMIT,
          select: { id: true, name: true, createdAt: true },
        }),
        this.prisma.evaluation.findMany({
          where: { userId },
          orderBy: [{ evaluatedAt: 'desc' }, { id: 'desc' }],
          take: RECENT_LIMIT,
          select: {
            id: true,
            usageOutcome: true,
            evaluatedAt: true,
            product: { select: { name: true } },
          },
        }),
      ]);

    const usageBreakdown = toUsageBreakdown(usageGroups);
    const priceBreakdown = toPriceBreakdown(priceGroups);

    return {
      totals: toTotals(products, evaluatedProducts, usageBreakdown),
      usageBreakdown,
      priceBreakdown,
      recentProducts: recentProducts.map(toRecentProduct),
      recentEvaluations: recentEvaluations.map(toRecentEvaluation),
    };
  }
}
