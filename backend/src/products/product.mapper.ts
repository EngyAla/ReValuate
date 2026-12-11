import {
  circularUsageLabel,
  priceCategoryLabel,
} from '../catalog/catalog.constants';
import type { Evaluation, Product, ProductImage, User } from '../generated/prisma/client';

/**
 * The 16 model inputs, in the order the ML team documents them. This array is
 * the contract shared by the product-to-ML mapper, the evaluation snapshot and
 * the staleness check, so the three can never disagree about what "the inputs"
 * are.
 */
export const MODEL_INPUT_KEYS = [
  'cut',
  'stains',
  'smell',
  'season',
  'condition',
  'pattern',
  'material',
  'pilling',
  'size',
  'holes',
  'colors',
  'trend',
  'category',
  'brand',
  'type',
  'styleHoles',
] as const;

export type ModelInputKey = (typeof MODEL_INPUT_KEYS)[number];
export type ModelInputs = Record<ModelInputKey, string | number | boolean | string[]>;

/** What the services load for a card, a detail page or a prediction. */
export type ProductRecord = Product & {
  images: ProductImage[];
  evaluation?: Evaluation | null;
  owner?: Pick<User, 'id' | 'fullName' | 'profileImageUrl' | 'city'> | null;
};

export interface EvaluationSummaryPayload {
  priceCategory: string;
  priceCategoryLabel: string;
  usageOutcome: string;
  usageOutcomeLabel: string;
  evaluatedAt: string;
  isStale: boolean;
}

export interface SellerPayload {
  id: string;
  fullName: string;
  /** "Nour A." — used on catalog cards where the full name is too long. */
  displayName: string;
  profileImageUrl: string | null;
  city: string | null;
}

export interface ProductSummaryPayload {
  id: string;
  name: string;
  coverImageUrl: string | null;
  imageCount: number;
  attributes: ModelInputs;
  seller: SellerPayload | null;
  isOwner: boolean;
  latestEvaluation: EvaluationSummaryPayload | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDetailPayload extends ProductSummaryPayload {
  attributeLabels: Record<ModelInputKey, string>;
  images: Array<{ id: string; url: string; sortOrder: number }>;
}

/** The 16 values exactly as the models consume them (arrays stay arrays). */
export const toModelInputs = (product: Product): ModelInputs => ({
  cut: [...product.cut],
  stains: product.stains,
  smell: product.smell,
  season: product.season,
  condition: product.condition,
  pattern: product.pattern,
  material: product.material,
  pilling: product.pilling,
  size: product.size,
  holes: product.holes,
  colors: [...product.colors],
  trend: product.trend,
  category: product.category,
  brand: product.brand,
  type: product.type,
  styleHoles: product.styleHoles,
});

const joined = (value: unknown): string =>
  Array.isArray(value) ? value.join(', ') : value === undefined || value === null ? '' : String(value);

/**
 * The same 16 values formatted for the Review screen ("Yes"/"No", "4").
 *
 * It takes inputs rather than a product so a saved evaluation can render the
 * labels of its classification-time snapshot after the product has changed.
 */
export const toInputLabels = (inputs: ModelInputs): Record<ModelInputKey, string> => ({
  cut: joined(inputs.cut),
  stains: joined(inputs.stains),
  smell: joined(inputs.smell),
  season: joined(inputs.season),
  condition: joined(inputs.condition),
  pattern: joined(inputs.pattern),
  material: joined(inputs.material),
  pilling: joined(inputs.pilling),
  size: joined(inputs.size),
  holes: joined(inputs.holes),
  colors: joined(inputs.colors),
  trend: joined(inputs.trend),
  category: joined(inputs.category),
  brand: joined(inputs.brand),
  type: joined(inputs.type),
  styleHoles: inputs.styleHoles === true ? 'Yes' : 'No',
});

export const toAttributeLabels = (product: Product): Record<ModelInputKey, string> =>
  toInputLabels(toModelInputs(product));

const sameValue = (left: unknown, right: unknown): boolean => {
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((entry, index) => entry === right[index]);
  }
  return left === right;
};

/**
 * A saved evaluation is stale when the product no longer matches the snapshot
 * that was classified. `jsonb` sorts object keys but keeps array order, so the
 * comparison is done field by field instead of on serialised JSON.
 */
export const isEvaluationStale = (
  product: Product,
  evaluation: Pick<Evaluation, 'attributeSnapshot'> | null | undefined,
): boolean => {
  if (!evaluation) {
    return false;
  }

  const snapshot = evaluation.attributeSnapshot as Record<string, unknown> | null;
  if (!snapshot || typeof snapshot !== 'object') {
    return true;
  }

  const current = toModelInputs(product);
  return MODEL_INPUT_KEYS.some((key) => !sameValue(snapshot[key], current[key]));
};

export const shortName = (fullName: string): string => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '';
  }
  if (parts.length === 1) {
    return parts[0];
  }
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
};

const toSeller = (owner: ProductRecord['owner']): SellerPayload | null => {
  if (!owner) {
    return null;
  }

  return {
    id: owner.id,
    fullName: owner.fullName,
    displayName: shortName(owner.fullName),
    profileImageUrl: owner.profileImageUrl ?? null,
    city: owner.city ?? null,
  };
};

export const toEvaluationSummary = (
  product: Product,
  evaluation: Evaluation | null | undefined,
): EvaluationSummaryPayload | null => {
  if (!evaluation) {
    return null;
  }

  return {
    priceCategory: evaluation.priceCategory,
    priceCategoryLabel: priceCategoryLabel(evaluation.priceCategory),
    usageOutcome: evaluation.usageOutcome,
    usageOutcomeLabel: circularUsageLabel(evaluation.usageOutcome),
    evaluatedAt: evaluation.evaluatedAt.toISOString(),
    isStale: isEvaluationStale(product, evaluation),
  };
};

export const toProductSummary = (
  product: ProductRecord,
  viewerId: string,
): ProductSummaryPayload => ({
  id: product.id,
  name: product.name,
  coverImageUrl: product.images[0]?.url ?? null,
  imageCount: product.images.length,
  attributes: toModelInputs(product),
  seller: toSeller(product.owner),
  isOwner: product.ownerId === viewerId,
  latestEvaluation: toEvaluationSummary(product, product.evaluation),
  createdAt: product.createdAt.toISOString(),
  updatedAt: product.updatedAt.toISOString(),
});

export const toProductDetail = (
  product: ProductRecord,
  viewerId: string,
): ProductDetailPayload => ({
  ...toProductSummary(product, viewerId),
  attributeLabels: toAttributeLabels(product),
  images: product.images.map((image) => ({
    id: image.id,
    url: image.url,
    sortOrder: image.sortOrder,
  })),
});
