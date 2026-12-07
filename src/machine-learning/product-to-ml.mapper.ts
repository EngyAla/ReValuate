import { ErrorCode } from '../common/constants/error-codes';
import { AppException, ErrorDetail } from '../common/exceptions/app.exception';
import type { Product } from '../generated/prisma/client';
import { ModelInputs, toModelInputs } from '../products/product.mapper';

/**
 * The request body the two models expect. It is deliberately spelled with the
 * model's own field name `styleholes` (all lowercase) and contains nothing
 * else: no id, no name, no image, no ownership fields.
 */
export interface MlRequestPayload {
  cut: string[];
  stains: string;
  smell: string;
  season: string;
  condition: number;
  pattern: string;
  material: string;
  pilling: number;
  size: string;
  holes: string;
  colors: string[];
  trend: string;
  category: string;
  brand: string;
  type: string;
  styleholes: boolean;
}

const ratingProblem = (key: string, value: unknown): string | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5
    ? null
    : `${key} must be an integer between 1 and 5`;

const textProblem = (key: string, value: unknown): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? null : `${key} is required`;

const listProblem = (key: string, value: unknown): string | null =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((entry) => typeof entry === 'string' && entry.trim().length > 0)
    ? null
    : `${key} must contain at least one value`;

const asText = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const asList = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((entry) => String(entry).trim()) : [];

const asRating = (value: unknown): number => (typeof value === 'number' ? value : 0);

/**
 * Product entity -> model request.
 *
 * The guard is defensive: every column is NOT NULL and vocabulary-validated at
 * the edge, so a malformed payload should be impossible. If it ever happens the
 * caller gets `PRODUCT_ATTRIBUTES_INCOMPLETE` and the models are not called at
 * all, rather than a silently misclassified garment.
 */
export const toMlRequest = (product: Product): MlRequestPayload => {
  const inputs: ModelInputs = toModelInputs(product);
  const problems: ErrorDetail[] = [];

  const check = (key: keyof ModelInputs, problem: string | null): void => {
    if (problem) {
      problems.push({ field: key, message: problem });
    }
  };

  const payload: MlRequestPayload = {
    cut: asList(inputs.cut),
    stains: asText(inputs.stains),
    smell: asText(inputs.smell),
    season: asText(inputs.season),
    condition: asRating(inputs.condition),
    pattern: asText(inputs.pattern),
    material: asText(inputs.material),
    pilling: asRating(inputs.pilling),
    size: asText(inputs.size),
    holes: asText(inputs.holes),
    colors: asList(inputs.colors),
    trend: asText(inputs.trend),
    category: asText(inputs.category),
    brand: asText(inputs.brand),
    type: asText(inputs.type),
    styleholes: inputs.styleHoles === true,
  };

  check('cut', listProblem('cut', inputs.cut));
  check('stains', textProblem('stains', inputs.stains));
  check('smell', textProblem('smell', inputs.smell));
  check('season', textProblem('season', inputs.season));
  check('condition', ratingProblem('condition', inputs.condition));
  check('pattern', textProblem('pattern', inputs.pattern));
  check('material', textProblem('material', inputs.material));
  check('pilling', ratingProblem('pilling', inputs.pilling));
  check('size', textProblem('size', inputs.size));
  check('holes', textProblem('holes', inputs.holes));
  check('colors', listProblem('colors', inputs.colors));
  check('trend', textProblem('trend', inputs.trend));
  check('category', textProblem('category', inputs.category));
  check('brand', textProblem('brand', inputs.brand));
  check('type', textProblem('type', inputs.type));
  check('styleHoles', typeof inputs.styleHoles === 'boolean' ? null : 'styleHoles is required');

  if (problems.length > 0) {
    throw new AppException(
      ErrorCode.PRODUCT_ATTRIBUTES_INCOMPLETE,
      'The product does not have all 16 attributes required by the models.',
      422,
      problems,
    );
  }

  return payload;
};
