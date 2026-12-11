import type { Evaluation, Prisma, Product } from '../generated/prisma/client';
import {
  isEvaluationStale,
  MODEL_INPUT_KEYS,
  ModelInputs,
  shortName,
  toAttributeLabels,
  toEvaluationSummary,
  toModelInputs,
  toProductDetail,
  toProductSummary,
} from './product.mapper';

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
  styleHoles: true,
  condition: 4,
  stains: 'No Stains',
  smell: 'No Smell',
  pilling: 5,
  holes: 'No Holes',
  createdAt: new Date('2026-12-07T08:40:00.000Z'),
  updatedAt: new Date('2026-12-07T08:40:00.000Z'),
} satisfies Product;

const snapshotOf = (values: ModelInputs): Prisma.JsonObject => values as unknown as Prisma.JsonObject;

describe('product mapper', () => {
  it('projects exactly the 16 model inputs, in the documented order', () => {
    const inputs = toModelInputs(product);

    expect(Object.keys(inputs)).toEqual([...MODEL_INPUT_KEYS]);
    expect(Object.keys(inputs)).toHaveLength(16);
    expect(inputs).not.toHaveProperty('name');
    expect(inputs).not.toHaveProperty('id');
  });

  it('keeps arrays as arrays with their values untouched', () => {
    const inputs = toModelInputs(product);

    expect(inputs.colors).toEqual(['Black', 'White']);
    expect(inputs.cut).toEqual(['Regular', 'C-Collar']);
    expect(Array.isArray(inputs.colors)).toBe(true);
    expect(Array.isArray(inputs.cut)).toBe(true);
    expect(typeof inputs.condition).toBe('number');
    expect(typeof inputs.pilling).toBe('number');
    expect(typeof inputs.styleHoles).toBe('boolean');
  });

  it('hands out copies so a caller cannot mutate the entity', () => {
    const inputs = toModelInputs(product);
    (inputs.colors as string[]).push('Red');

    expect(product.colors).toEqual(['Black', 'White']);
  });

  it('formats the review-screen labels', () => {
    const labels = toAttributeLabels(product);

    expect(labels.styleHoles).toBe('Yes');
    expect(labels.condition).toBe('4');
    expect(labels.pilling).toBe('5');
    expect(labels.colors).toBe('Black, White');
    expect(labels.cut).toBe('Regular, C-Collar');

    expect(toAttributeLabels({ ...product, styleHoles: false }).styleHoles).toBe('No');
  });

  it('detects a saved evaluation that no longer matches the product', () => {
    const snapshot = snapshotOf(toModelInputs(product));
    const evaluation = { attributeSnapshot: snapshot } as Pick<Evaluation, 'attributeSnapshot'>;

    expect(isEvaluationStale(product, evaluation)).toBe(false);

    // jsonb reorders object keys; that alone must never look like an edit.
    const reordered = Object.fromEntries(Object.entries(snapshot).reverse());
    expect(isEvaluationStale(product, { attributeSnapshot: reordered })).toBe(false);

    expect(
      isEvaluationStale({ ...product, condition: 3 }, { attributeSnapshot: snapshot }),
    ).toBe(true);
    expect(
      isEvaluationStale({ ...product, colors: ['Black'] }, { attributeSnapshot: snapshot }),
    ).toBe(true);
    expect(
      isEvaluationStale({ ...product, styleHoles: false }, { attributeSnapshot: snapshot }),
    ).toBe(true);
  });

  it('shortens seller names for catalog cards', () => {
    expect(shortName('Nour Ahmed')).toBe('Nour A.');
    expect(shortName('Nour')).toBe('Nour');
    expect(shortName('  Nour   Abdallah   Ahmed ')).toBe('Nour A.');
  });

  it('renders evaluation labels and staleness for the UI', () => {
    const evaluation = {
      priceCategory: 'FROM_50_TO_100',
      usageOutcome: 'REUSE',
      evaluatedAt: new Date('2026-12-07T09:12:44.000Z'),
      attributeSnapshot: snapshotOf(toModelInputs(product)),
    } as Evaluation;

    expect(toEvaluationSummary(product, evaluation)).toEqual({
      priceCategory: 'FROM_50_TO_100',
      priceCategoryLabel: '50–100',
      usageOutcome: 'REUSE',
      usageOutcomeLabel: 'Reuse',
      evaluatedAt: '2026-12-07T09:12:44.000Z',
      isStale: false,
    });

    expect(toEvaluationSummary(product, null)).toBeNull();
  });

  it('shapes the detail payload without leaking the owner id', () => {
    const detail = toProductDetail(
      {
        ...product,
        owner: {
          id: product.ownerId,
          fullName: 'Nour Ahmed',
          profileImageUrl: null,
          city: 'Cairo',
        },
        images: [
          {
            id: 'img-1',
            productId: product.id,
            url: 'https://cdn.test/one.png',
            publicId: 'products/one',
            mimeType: 'image/png',
            sizeBytes: 100,
            sortOrder: 0,
            createdAt: new Date('2026-12-07T08:40:00.000Z'),
          },
        ],
        evaluation: null,
      },
      product.ownerId,
    );

    expect(detail.isOwner).toBe(true);
    expect(detail.coverImageUrl).toBe('https://cdn.test/one.png');
    expect(detail.images).toEqual([
      { id: 'img-1', url: 'https://cdn.test/one.png', sortOrder: 0 },
    ]);
    expect(detail.seller).toEqual({
      id: product.ownerId,
      fullName: 'Nour Ahmed',
      displayName: 'Nour A.',
      profileImageUrl: null,
      city: 'Cairo',
    });
    expect(detail.latestEvaluation).toBeNull();
    expect(detail).not.toHaveProperty('ownerId');
  });

  it('marks somebody else\'s listing as not owned', () => {
    const summary = toProductSummary(
      { ...product, images: [], evaluation: null, owner: null },
      '99999999-9999-4999-8999-999999999999',
    );

    expect(summary.isOwner).toBe(false);
    expect(summary.coverImageUrl).toBeNull();
    expect(summary.imageCount).toBe(0);
  });
});
