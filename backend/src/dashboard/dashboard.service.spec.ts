import { DashboardService } from './dashboard.service';

const createService = () => {
  const prisma = {
    product: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    evaluation: {
      count: jest.fn(),
      groupBy: jest.fn(),
      findMany: jest.fn(),
    },
    // The production call is `$transaction([...])`; the mock only has to await
    // the queries, so the assertions can inspect them individually.
    $transaction: jest.fn(async (operations: Array<Promise<unknown>>) => Promise.all(operations)),
  };

  return { service: new DashboardService(prisma as never), prisma };
};

describe('DashboardService', () => {
  it('derives every figure from the caller\'s own rows in one batched call', async () => {
    const { service, prisma } = createService();

    prisma.product.count.mockResolvedValue(3);
    prisma.evaluation.count.mockResolvedValue(3);
    prisma.evaluation.groupBy
      .mockResolvedValueOnce([
        { usageOutcome: 'REUSE', _count: { _all: 2 } },
        { usageOutcome: 'EXPORT', _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([
        { priceCategory: 'UNDER_50', _count: { _all: 2 } },
        { priceCategory: 'FROM_100_TO_150', _count: { _all: 1 } },
      ]);
    prisma.product.findMany.mockResolvedValue([
      { id: 'p1', name: 'Vintage denim jacket', createdAt: new Date('2026-12-07T08:40:00.000Z') },
    ]);
    prisma.evaluation.findMany.mockResolvedValue([
      {
        id: 'e1',
        usageOutcome: 'REUSE',
        evaluatedAt: new Date('2026-12-07T09:32:00.000Z'),
        product: { name: 'Vintage denim jacket' },
      },
    ]);

    const summary = await service.summary('user-1');

    expect(summary.totals).toEqual({
      products: 3,
      evaluatedProducts: 3,
      usagePredictions: 2,
      exportPredictions: 1,
      recyclePredictions: 0,
    });
    expect(summary.usageBreakdown).toEqual([
      { usage: 'REUSE', label: 'Reuse', count: 2 },
      { usage: 'EXPORT', label: 'Export', count: 1 },
      { usage: 'RECYCLE', label: 'Recycle', count: 0 },
    ]);
    expect(summary.priceBreakdown).toEqual([
      { priceCategory: 'UNDER_50', label: 'Less than 50', count: 2 },
      { priceCategory: 'FROM_50_TO_100', label: '50–100', count: 0 },
      { priceCategory: 'FROM_100_TO_150', label: '100–150', count: 1 },
    ]);
    expect(summary.recentProducts).toEqual([
      { id: 'p1', name: 'Vintage denim jacket', createdAt: '2026-12-07T08:40:00.000Z' },
    ]);
    expect(summary.recentEvaluations).toEqual([
      {
        id: 'e1',
        productName: 'Vintage denim jacket',
        usage: 'REUSE',
        usageLabel: 'Reuse',
        evaluatedAt: '2026-12-07T09:32:00.000Z',
      },
    ]);

    // The invariant the screen promises: both charts agree with the KPI card.
    const usageSum = summary.usageBreakdown.reduce((total, entry) => total + entry.count, 0);
    const priceSum = summary.priceBreakdown.reduce((total, entry) => total + entry.count, 0);
    expect(usageSum).toBe(summary.totals.evaluatedProducts);
    expect(priceSum).toBe(summary.totals.evaluatedProducts);
  });

  it('scopes every query to the authenticated member', async () => {
    const { service, prisma } = createService();

    prisma.product.count.mockResolvedValue(0);
    prisma.evaluation.count.mockResolvedValue(0);
    prisma.evaluation.groupBy.mockResolvedValue([]);
    prisma.product.findMany.mockResolvedValue([]);
    prisma.evaluation.findMany.mockResolvedValue([]);

    await service.summary('user-42');

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.product.count).toHaveBeenCalledWith({ where: { ownerId: 'user-42' } });
    expect(prisma.evaluation.count).toHaveBeenCalledWith({ where: { userId: 'user-42' } });
    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ownerId: 'user-42' }, take: 3 }),
    );
    expect(prisma.evaluation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-42' }, take: 3 }),
    );
    expect(prisma.evaluation.groupBy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ where: { userId: 'user-42' } }),
    );
    expect(prisma.evaluation.groupBy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ where: { userId: 'user-42' } }),
    );
  });

  it('returns zeros and empty lists for an account with no data', async () => {
    const { service, prisma } = createService();

    prisma.product.count.mockResolvedValue(0);
    prisma.evaluation.count.mockResolvedValue(0);
    prisma.evaluation.groupBy.mockResolvedValue([]);
    prisma.product.findMany.mockResolvedValue([]);
    prisma.evaluation.findMany.mockResolvedValue([]);

    const summary = await service.summary('user-empty');

    expect(summary.totals).toEqual({
      products: 0,
      evaluatedProducts: 0,
      usagePredictions: 0,
      exportPredictions: 0,
      recyclePredictions: 0,
    });
    expect(summary.usageBreakdown.map((entry) => entry.count)).toEqual([0, 0, 0]);
    expect(summary.priceBreakdown.map((entry) => entry.count)).toEqual([0, 0, 0]);
    expect(summary.recentProducts).toEqual([]);
    expect(summary.recentEvaluations).toEqual([]);
  });
});
