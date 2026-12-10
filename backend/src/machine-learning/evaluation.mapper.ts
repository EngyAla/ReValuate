import { circularUsageLabel, priceCategoryLabel } from '../catalog/catalog.constants';
import type { Evaluation, Product, ProductImage } from '../generated/prisma/client';
import {
  ModelInputs,
  ModelInputKey,
  isEvaluationStale,
  toInputLabels,
  toModelInputs,
} from '../products/product.mapper';

/** What the history and detail queries load: the classification plus its product. */
export type EvaluationRecord = Evaluation & {
  product: Product & { images: ProductImage[] };
};

export interface EvaluationProductRef {
  id: string;
  name: string;
  thumbnailUrl: string | null;
}

export interface EvaluationHistoryItem {
  id: string;
  product: EvaluationProductRef;
  priceCategory: string;
  priceCategoryLabel: string;
  usageOutcome: string;
  usageOutcomeLabel: string;
  evaluatedAt: string;
  isStale: boolean;
}

export interface EvaluationDetailPayload extends EvaluationHistoryItem {
  /** The 16 values as they were when the models classified the product. */
  attributeSnapshot: ModelInputs;
  attributeLabels: Record<ModelInputKey, string>;
  createdAt: string;
  updatedAt: string;
}

/**
 * The snapshot is written by this service, so a straight cast is safe; the
 * fallback only protects against a row that predates the current shape.
 */
const snapshotOf = (record: EvaluationRecord): ModelInputs => {
  const raw = record.attributeSnapshot as unknown;
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw)
    ? (raw as ModelInputs)
    : toModelInputs(record.product);
};

const toProductRef = (product: EvaluationRecord['product']): EvaluationProductRef => ({
  id: product.id,
  name: product.name,
  thumbnailUrl: product.images[0]?.url ?? null,
});

export const toEvaluationHistoryItem = (record: EvaluationRecord): EvaluationHistoryItem => ({
  id: record.id,
  product: toProductRef(record.product),
  priceCategory: record.priceCategory,
  priceCategoryLabel: priceCategoryLabel(record.priceCategory),
  usageOutcome: record.usageOutcome,
  usageOutcomeLabel: circularUsageLabel(record.usageOutcome),
  evaluatedAt: record.evaluatedAt.toISOString(),
  isStale: isEvaluationStale(record.product, record),
});

export const toEvaluationDetail = (record: EvaluationRecord): EvaluationDetailPayload => {
  const attributeSnapshot = snapshotOf(record);

  return {
    ...toEvaluationHistoryItem(record),
    attributeSnapshot,
    attributeLabels: toInputLabels(attributeSnapshot),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
};
