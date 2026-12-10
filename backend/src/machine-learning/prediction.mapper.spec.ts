import { ErrorCode } from '../common/constants/error-codes';
import { AppException } from '../common/exceptions/app.exception';
import type { Product } from '../generated/prisma/client';
import {
  toCombinedResponse,
  toPricePrediction,
  toUsagePrediction,
} from './prediction.mapper';

/** Captured from the deployed Space on 2026-12-07. */
const REAL_PRICE_BODY = {
  predicted_price_range: '50-100',
  probabilities: { '100-150': 0.26, '50-100': 0.43, '<50': 0.31 },
};

const REAL_USAGE_BODY = {
  predicted_usage: 'Reuse',
  probabilities: { Export: 0.0367, Recycle: 0.06, Reuse: 0.9033 },
};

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

const capture = (run: () => unknown): AppException => {
  try {
    run();
  } catch (error) {
    return error as AppException;
  }
  throw new Error('expected the mapper to reject the response');
};

describe('price response mapping', () => {
  it('maps the upstream range to the API code and label', () => {
    const price = toPricePrediction(REAL_PRICE_BODY);

    expect(price.priceCategory).toBe('FROM_50_TO_100');
    expect(price.priceCategoryLabel).toBe('50–100');
  });

  it('returns all three classes in catalogue order regardless of upstream order', () => {
    const price = toPricePrediction(REAL_PRICE_BODY);

    expect(price.probabilities.map((entry) => entry.value)).toEqual([
      'UNDER_50',
      'FROM_50_TO_100',
      'FROM_100_TO_150',
    ]);
    expect(price.probabilities.map((entry) => entry.probability)).toEqual([0.31, 0.43, 0.26]);
    expect(price.probabilities[1].label).toBe('50–100');
  });

  it.each(['<50', '50-100', '100-150'])('accepts the upstream label %s', (range) => {
    const expected: Record<string, string> = {
      '<50': 'UNDER_50',
      '50-100': 'FROM_50_TO_100',
      '100-150': 'FROM_100_TO_150',
    };

    expect(
      toPricePrediction({ predicted_price_range: range, probabilities: {} }).priceCategory,
    ).toBe(expected[range]);
  });

  it('rejects a label outside the closed set', () => {
    const error = capture(() =>
      toPricePrediction({ predicted_price_range: '200-300', probabilities: {} }),
    );

    expect(error.code).toBe(ErrorCode.ML_INVALID_RESPONSE);
    expect(error.getStatus()).toBe(502);
    expect(error.details?.[0].field).toBe('price');
  });

  it('rejects a body that is not an object', () => {
    expect(capture(() => toPricePrediction('<html>502</html>')).code).toBe(
      ErrorCode.ML_INVALID_RESPONSE,
    );
  });

  it('drops probabilities that are missing or not finite', () => {
    const price = toPricePrediction({
      predicted_price_range: '50-100',
      probabilities: { '<50': 0.2, '50-100': '0.5', '100-150': 0.3 },
    });

    expect(price.probabilities).toEqual([
      { value: 'UNDER_50', label: 'Less than 50', probability: 0.2 },
      { value: 'FROM_100_TO_150', label: '100–150', probability: 0.3 },
    ]);
  });
});

describe('usage response mapping', () => {
  it('maps the upstream outcome to the API code and label', () => {
    const usage = toUsagePrediction(REAL_USAGE_BODY);

    expect(usage.usageOutcome).toBe('REUSE');
    expect(usage.usageOutcomeLabel).toBe('Reuse');
  });

  it('reads the capitalised probability keys the deployed model returns', () => {
    const usage = toUsagePrediction(REAL_USAGE_BODY);

    expect(usage.probabilities).toEqual([
      { value: 'REUSE', label: 'Reuse', probability: 0.9033 },
      { value: 'EXPORT', label: 'Export', probability: 0.0367 },
      { value: 'RECYCLE', label: 'Recycle', probability: 0.06 },
    ]);
  });

  it('matches the predicted outcome case-insensitively', () => {
    expect(toUsagePrediction({ predicted_usage: 'recycle' }).usageOutcome).toBe('RECYCLE');
    expect(toUsagePrediction({ predicted_usage: 'EXPORT' }).usageOutcome).toBe('EXPORT');
  });

  it('rejects an unknown outcome with no guessed fallback', () => {
    const error = capture(() => toUsagePrediction({ predicted_usage: 'RECYCLING' }));

    expect(error.code).toBe(ErrorCode.ML_INVALID_RESPONSE);
    expect(error.details?.[0].field).toBe('usage');
  });
});

describe('response envelopes', () => {
  it('wraps both results with the attributes that produced them', () => {
    const price = toPricePrediction(REAL_PRICE_BODY);
    const usage = toUsagePrediction(REAL_USAGE_BODY);
    const combined = toCombinedResponse(product, price, usage);

    expect(combined.productId).toBe(product.id);
    expect(combined.price).toEqual(price);
    expect(combined.usage).toEqual(usage);
    expect(combined.attributes.colors).toEqual(['Black', 'White']);
    expect(combined.attributes.styleHoles).toBe(false);
    expect(new Date(combined.generatedAt).toISOString()).toBe(combined.generatedAt);
  });
});
