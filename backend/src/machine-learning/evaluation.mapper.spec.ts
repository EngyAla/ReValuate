import type { Evaluation, Product, ProductImage } from '../generated/prisma/client';
import { EvaluationRecord, toEvaluationDetail, toEvaluationHistoryItem } from './evaluation.mapper';
import { toModelInputs } from '../products/product.mapper';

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

const image = {
  id: '33333333-3333-4333-8333-333333333333',
  productId: product.id,
  url: 'https://cdn.revaluate.test/products/cover.png',
  publicId: 'smart-thrift-store/products/cover',
  mimeType: 'image/png',
  sizeBytes: 512,
  sortOrder: 0,
  createdAt: new Date('2026-12-07T08:40:00.000Z'),
} satisfies ProductImage;

const evaluation = {
  id: '44444444-4444-4444-8444-444444444444',
  productId: product.id,
  userId: product.ownerId,
  priceCategory: 'FROM_50_TO_100',
  usageOutcome: 'REUSE',
  attributeSnapshot: toModelInputs(product),
  evaluatedAt: new Date('2026-12-07T09:32:00.000Z'),
  createdAt: new Date('2026-12-07T09:32:00.000Z'),
  updatedAt: new Date('2026-12-07T09:32:00.000Z'),
} satisfies Evaluation;

const recordOf = (overrides: Partial<Evaluation> = {}): EvaluationRecord => ({
  ...evaluation,
  ...overrides,
  product: { ...product, images: [image] },
});

describe('evaluation mapper', () => {
  it('renders a history card with the cover photo and readable labels', () => {
    const item = toEvaluationHistoryItem(recordOf());

    expect(item).toEqual({
      id: evaluation.id,
      product: {
        id: product.id,
        name: 'Vintage denim jacket',
        thumbnailUrl: image.url,
      },
      priceCategory: 'FROM_50_TO_100',
      priceCategoryLabel: '50–100',
      usageOutcome: 'REUSE',
      usageOutcomeLabel: 'Reuse',
      evaluatedAt: '2026-12-07T09:32:00.000Z',
      isStale: false,
    });
  });

  it('reports a product edited after the classification as stale', () => {
    const record = recordOf();
    record.product.condition = 2;

    const item = toEvaluationHistoryItem(record);
    const detail = toEvaluationDetail(record);

    expect(item.isStale).toBe(true);
    // The stored result keeps the values it was produced from, not the new ones.
    expect(detail.attributeSnapshot.condition).toBe(4);
    expect(detail.attributeLabels.condition).toBe('4');
    expect(detail.attributeSnapshot.colors).toEqual(['Black', 'White']);
  });

  it('returns the classification-time snapshot and its labels', () => {
    const detail = toEvaluationDetail(recordOf());

    expect(detail.attributeSnapshot).toEqual(toModelInputs(product));
    expect(detail.attributeLabels).toMatchObject({
      cut: 'Regular, C-Collar',
      colors: 'Black, White',
      condition: '4',
      pilling: '5',
      styleHoles: 'No',
    });
    expect(detail.createdAt).toBe('2026-12-07T09:32:00.000Z');
    expect(detail.updatedAt).toBe('2026-12-07T09:32:00.000Z');
  });

  it('falls back to the current product when the snapshot is not an object', () => {
    const detail = toEvaluationDetail(recordOf({ attributeSnapshot: [] }));

    expect(detail.attributeSnapshot).toEqual(toModelInputs(product));
    expect(detail.isStale).toBe(true);
  });

  it('tolerates a product without photos', () => {
    const record: EvaluationRecord = { ...evaluation, product: { ...product, images: [] } };

    expect(toEvaluationHistoryItem(record).product.thumbnailUrl).toBeNull();
  });
});
