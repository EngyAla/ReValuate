import {
  CIRCULAR_USAGES,
  circularUsageLabel,
  PRICE_CATEGORIES,
} from '../catalog/catalog.constants';

/**
 * The dashboard payload. The two breakdowns always carry every vocabulary
 * value, in catalogue order, so the frontend can render a zero-length bar
 * instead of inventing the missing categories.
 */
export interface DashboardTotals {
  products: number;
  evaluatedProducts: number;
  usagePredictions: number;
  exportPredictions: number;
  recyclePredictions: number;
}

export interface UsageBreakdownEntry {
  usage: string;
  label: string;
  count: number;
}

export interface PriceBreakdownEntry {
  priceCategory: string;
  label: string;
  count: number;
}

export interface RecentProductEntry {
  id: string;
  name: string;
  createdAt: string;
}

export interface RecentEvaluationEntry {
  id: string;
  productName: string;
  usage: string;
  usageLabel: string;
  evaluatedAt: string;
}

export interface DashboardSummaryPayload {
  totals: DashboardTotals;
  usageBreakdown: UsageBreakdownEntry[];
  priceBreakdown: PriceBreakdownEntry[];
  recentProducts: RecentProductEntry[];
  recentEvaluations: RecentEvaluationEntry[];
}

/**
 * The subset of a Prisma `groupBy` row this mapper needs.
 *
 * Prisma 7 types `_count` as `true | { ...counts } | undefined` on the generic
 * aggregate result, so the mapper narrows it once instead of leaking the union
 * into the service.
 */
export interface UsageGroupRow {
  usageOutcome: string;
  _count?: unknown;
}

export interface PriceGroupRow {
  priceCategory: string;
  _count?: unknown;
}

const groupCount = (count: unknown): number => {
  if (typeof count !== 'object' || count === null) {
    return 0;
  }

  const all = (count as { _all?: unknown })._all;

  return typeof all === 'number' ? all : 0;
};

const countFor = (rows: Array<{ code: string; count: number }>, code: string): number =>
  rows.find((row) => row.code === code)?.count ?? 0;

export const toUsageBreakdown = (rows: UsageGroupRow[]): UsageBreakdownEntry[] => {
  const counts = new Map(rows.map((row) => [row.usageOutcome, groupCount(row._count)]));

  return CIRCULAR_USAGES.map((option) => ({
    usage: option.value,
    label: option.label,
    count: counts.get(option.value) ?? 0,
  }));
};

export const toPriceBreakdown = (rows: PriceGroupRow[]): PriceBreakdownEntry[] => {
  const counts = new Map(rows.map((row) => [row.priceCategory, groupCount(row._count)]));

  return PRICE_CATEGORIES.map((option) => ({
    priceCategory: option.value,
    label: option.label,
    count: counts.get(option.value) ?? 0,
  }));
};

/**
 * The five KPI cards are all derived from the same two aggregates: the
 * breakdowns are the source of truth and the per-usage totals are read back
 * out of them, so a card can never disagree with its chart.
 */
export const toTotals = (
  products: number,
  evaluatedProducts: number,
  usageBreakdown: UsageBreakdownEntry[],
): DashboardTotals => {
  const rows = usageBreakdown.map((entry) => ({ code: entry.usage, count: entry.count }));

  return {
    products,
    evaluatedProducts,
    usagePredictions: countFor(rows, 'REUSE'),
    exportPredictions: countFor(rows, 'EXPORT'),
    recyclePredictions: countFor(rows, 'RECYCLE'),
  };
};

export const toRecentProduct = (product: {
  id: string;
  name: string;
  createdAt: Date;
}): RecentProductEntry => ({
  id: product.id,
  name: product.name,
  createdAt: product.createdAt.toISOString(),
});

export const toRecentEvaluation = (evaluation: {
  id: string;
  usageOutcome: string;
  evaluatedAt: Date;
  product: { name: string };
}): RecentEvaluationEntry => ({
  id: evaluation.id,
  productName: evaluation.product.name,
  usage: evaluation.usageOutcome,
  usageLabel: circularUsageLabel(evaluation.usageOutcome),
  evaluatedAt: evaluation.evaluatedAt.toISOString(),
});
