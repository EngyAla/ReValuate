import {
  CIRCULAR_USAGES,
  CatalogOption,
  PRICE_CATEGORIES,
  circularUsageLabel,
  labelFor,
  priceCategoryLabel,
} from '../catalog/catalog.constants';
import { ErrorCode } from '../common/constants/error-codes';
import { AppException } from '../common/exceptions/app.exception';
import type { Product } from '../generated/prisma/client';
import { ModelInputs, toModelInputs } from '../products/product.mapper';

export interface ModelProbability {
  value: string;
  label: string;
  probability: number;
}

export interface PricePredictionPayload {
  priceCategory: string;
  priceCategoryLabel: string;
  probabilities: ModelProbability[];
}

export interface UsagePredictionPayload {
  usageOutcome: string;
  usageOutcomeLabel: string;
  probabilities: ModelProbability[];
}

export interface PricePredictionResponse {
  productId: string;
  generatedAt: string;
  attributes: ModelInputs;
  price: PricePredictionPayload;
}

export interface UsagePredictionResponse {
  productId: string;
  generatedAt: string;
  attributes: ModelInputs;
  usage: UsagePredictionPayload;
}

export interface CombinedPredictionResponse {
  productId: string;
  generatedAt: string;
  attributes: ModelInputs;
  price: PricePredictionPayload;
  usage: UsagePredictionPayload;
}

/**
 * The service answers with the dataset's short labels; the rest of the API
 * speaks codes. Anything outside these three values is a contract change, not
 * something to guess at.
 *
 * The keys are the upstream spellings verbatim, because the same maps are used
 * to read the `probabilities` object. The usage keys are capitalised by the
 * deployed model (`"Reuse"`), so the prediction lookup is case-insensitive.
 */
const PRICE_RESPONSE_MAP = new Map<string, string>([
  ['<50', 'UNDER_50'],
  ['50-100', 'FROM_50_TO_100'],
  ['100-150', 'FROM_100_TO_150'],
]);

const USAGE_RESPONSE_MAP = new Map<string, string>([
  ['Reuse', 'REUSE'],
  ['Export', 'EXPORT'],
  ['Recycle', 'RECYCLE'],
]);

const invalidResponse = (model: string, reason: string): AppException =>
  new AppException(
    ErrorCode.ML_INVALID_RESPONSE,
    'The prediction service returned a response we could not interpret.',
    502,
    [{ field: model, message: reason }],
  );

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const toProbabilities = (
  raw: unknown,
  codes: Map<string, string>,
  options: ReadonlyArray<CatalogOption<string>>,
): ModelProbability[] => {
  const record = asRecord(raw);
  if (!record) {
    return [];
  }

  // Catalogue order keeps the payload deterministic regardless of how the
  // upstream model serialises its object.
  return options
    .map(({ value, label }) => {
      const upstreamKey = [...codes.entries()].find(([, code]) => code === value)?.[0];
      const probability = upstreamKey ? record[upstreamKey] : undefined;

      return typeof probability === 'number' && Number.isFinite(probability)
        ? { value, label, probability: Number(probability.toFixed(4)) }
        : null;
    })
    .filter((entry): entry is ModelProbability => entry !== null);
};

export const toPricePrediction = (raw: unknown): PricePredictionPayload => {
  const body = asRecord(raw);
  if (!body) {
    throw invalidResponse('price', 'response body is not a JSON object');
  }

  const range = typeof body.predicted_price_range === 'string' ? body.predicted_price_range.trim() : '';
  const code = PRICE_RESPONSE_MAP.get(range);
  if (!code) {
    throw invalidResponse('price', `unexpected predicted_price_range "${range}"`);
  }

  return {
    priceCategory: code,
    priceCategoryLabel: priceCategoryLabel(code),
    probabilities: toProbabilities(body.probabilities, PRICE_RESPONSE_MAP, PRICE_CATEGORIES),
  };
};

export const toUsagePrediction = (raw: unknown): UsagePredictionPayload => {
  const body = asRecord(raw);
  if (!body) {
    throw invalidResponse('usage', 'response body is not a JSON object');
  }

  const outcome = typeof body.predicted_usage === 'string' ? body.predicted_usage.trim() : '';
  const code = [...USAGE_RESPONSE_MAP.entries()].find(
    ([label]) => label.toLowerCase() === outcome.toLowerCase(),
  )?.[1];
  if (!code) {
    throw invalidResponse('usage', `unexpected predicted_usage "${outcome}"`);
  }

  return {
    usageOutcome: code,
    usageOutcomeLabel: circularUsageLabel(code),
    probabilities: toProbabilities(body.probabilities, USAGE_RESPONSE_MAP, CIRCULAR_USAGES),
  };
};

export const toPriceResponse = (product: Product, price: PricePredictionPayload): PricePredictionResponse => ({
  productId: product.id,
  generatedAt: new Date().toISOString(),
  attributes: toModelInputs(product),
  price,
});

export const toUsageResponse = (product: Product, usage: UsagePredictionPayload): UsagePredictionResponse => ({
  productId: product.id,
  generatedAt: new Date().toISOString(),
  attributes: toModelInputs(product),
  usage,
});

export const toCombinedResponse = (
  product: Product,
  price: PricePredictionPayload,
  usage: UsagePredictionPayload,
): CombinedPredictionResponse => ({
  productId: product.id,
  generatedAt: new Date().toISOString(),
  attributes: toModelInputs(product),
  price,
  usage,
});

/** `labelFor` is re-exported so the evaluation service can render stored codes. */
export { labelFor };
