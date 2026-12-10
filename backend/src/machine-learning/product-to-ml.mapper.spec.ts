import { ErrorCode } from '../common/constants/error-codes';
import { AppException } from '../common/exceptions/app.exception';
import type { Product } from '../generated/prisma/client';
import { MlRequestPayload, toMlRequest } from './product-to-ml.mapper';

const product = {
  id: '11111111-1111-4111-8111-111111111111',
  ownerId: '22222222-2222-4222-8222-222222222222',
  name: 'Vintage denim jacket',
  category: 'Ladies',
  brand: 'H&M',
  type: 'Jacket',
  size: 'M',
  season: 'All',
  material: '100% Cotton',
  colors: ['Black', 'White'],
  cut: ['Regular', 'C-Collar'],
  pattern: 'No Pattern',
  trend: 'Denim',
  styleHoles: false,
  condition: 4,
  stains: 'No Stains',
  smell: 'No Smell',
  pilling: 5,
  holes: 'No Holes',
  createdAt: new Date('2026-12-07T08:40:00.000Z'),
  updatedAt: new Date('2026-12-07T08:40:00.000Z'),
} satisfies Product;

/**
 * The upstream contract, pinned literally. A typo in a key name here would
 * only surface as a 422 from the deployed model, so the test is the only cheap
 * guard.
 */
const UPSTREAM_KEYS: Array<keyof MlRequestPayload> = [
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
  'styleholes',
];

const capture = (run: () => unknown): AppException => {
  try {
    run();
  } catch (error) {
    return error as AppException;
  }
  throw new Error('expected the mapper to reject the product');
};

describe('toMlRequest', () => {
  it('sends exactly the 16 upstream fields, in the documented order', () => {
    const payload = toMlRequest(product);

    expect(Object.keys(payload)).toEqual(UPSTREAM_KEYS);
    expect(Object.keys(payload)).toHaveLength(16);
  });

  it('never leaks listing metadata or ownership into the payload', () => {
    const payload = toMlRequest(product) as unknown as Record<string, unknown>;

    expect(payload).not.toHaveProperty('name');
    expect(payload).not.toHaveProperty('id');
    expect(payload).not.toHaveProperty('ownerId');
    expect(payload).not.toHaveProperty('images');
    // The model's own spelling, not the column's camelCase.
    expect(payload).not.toHaveProperty('styleHoles');
    expect(payload.styleholes).toBe(false);
  });

  it('keeps arrays as arrays and ratings as numbers', () => {
    const payload = toMlRequest(product);

    expect(payload.colors).toEqual(['Black', 'White']);
    expect(payload.cut).toEqual(['Regular', 'C-Collar']);
    expect(typeof payload.condition).toBe('number');
    expect(typeof payload.pilling).toBe('number');
    expect(payload.condition).toBe(4);
    expect(payload.pilling).toBe(5);
  });

  it('rejects an incomplete product instead of calling the model', () => {
    const broken = { ...product, material: '', condition: 9 } satisfies Product;
    const error = capture(() => toMlRequest(broken));

    expect(error.code).toBe(ErrorCode.PRODUCT_ATTRIBUTES_INCOMPLETE);
    expect(error.getStatus()).toBe(422);
    expect(error.details).toEqual(
      expect.arrayContaining([
        { field: 'material', message: 'material is required' },
        { field: 'condition', message: 'condition must be an integer between 1 and 5' },
      ]),
    );
  });

  it('rejects empty multi-selects', () => {
    const broken = { ...product, colors: [], cut: [] } satisfies Product;
    const error = capture(() => toMlRequest(broken));

    expect(error.code).toBe(ErrorCode.PRODUCT_ATTRIBUTES_INCOMPLETE);
    expect(error.details).toEqual(
      expect.arrayContaining([
        { field: 'colors', message: 'colors must contain at least one value' },
        { field: 'cut', message: 'cut must contain at least one value' },
      ]),
    );
  });
});
