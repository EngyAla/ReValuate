import {
  toPriceBreakdown,
  toRecentEvaluation,
  toRecentProduct,
  toTotals,
  toUsageBreakdown,
} from './dashboard.mapper';

describe('dashboard mapper', () => {
  it('zero-fills every usage value in catalogue order', () => {
    expect(toUsageBreakdown([{ usageOutcome: 'REUSE', _count: { _all: 4 } }])).toEqual([
      { usage: 'REUSE', label: 'Reuse', count: 4 },
      { usage: 'EXPORT', label: 'Export', count: 0 },
      { usage: 'RECYCLE', label: 'Recycle', count: 0 },
    ]);
  });

  it('zero-fills every price category in catalogue order', () => {
    expect(toPriceBreakdown([{ priceCategory: 'FROM_100_TO_150', _count: { _all: 2 } }])).toEqual([
      { priceCategory: 'UNDER_50', label: 'Less than 50', count: 0 },
      { priceCategory: 'FROM_50_TO_100', label: '50–100', count: 0 },
      { priceCategory: 'FROM_100_TO_150', label: '100–150', count: 2 },
    ]);
  });

  it('derives the five KPI cards from the usage breakdown', () => {
    const totals = toTotals(12, 9, [
      { usage: 'REUSE', label: 'Reuse', count: 5 },
      { usage: 'EXPORT', label: 'Export', count: 2 },
      { usage: 'RECYCLE', label: 'Recycle', count: 2 },
    ]);

    expect(totals).toEqual({
      products: 12,
      evaluatedProducts: 9,
      usagePredictions: 5,
      exportPredictions: 2,
      recyclePredictions: 2,
    });
  });

  it('serialises the recent lists', () => {
    expect(
      toRecentProduct({
        id: 'p1',
        name: 'Vintage denim jacket',
        createdAt: new Date('2026-12-07T08:40:00.000Z'),
      }),
    ).toEqual({
      id: 'p1',
      name: 'Vintage denim jacket',
      createdAt: '2026-12-07T08:40:00.000Z',
    });

    expect(
      toRecentEvaluation({
        id: 'e1',
        usageOutcome: 'REUSE',
        evaluatedAt: new Date('2026-12-07T09:32:00.000Z'),
        product: { name: 'Vintage denim jacket' },
      }),
    ).toEqual({
      id: 'e1',
      productName: 'Vintage denim jacket',
      usage: 'REUSE',
      usageLabel: 'Reuse',
      evaluatedAt: '2026-12-07T09:32:00.000Z',
    });
  });
});
