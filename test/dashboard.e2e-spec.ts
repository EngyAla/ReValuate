import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { CloudinaryService } from '../src/cloudinary/cloudinary.service';
import type { Prisma } from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import { PRODUCT_INPUT_EXAMPLE } from '../src/products/dto/create-product.dto';
import { createE2eApp, hasTestDatabase, resetDatabase } from './helpers/test-app';

const API = '/api/v1';
const PASSWORD = 'Thrift2026';

/** Real PNG signature followed by filler bytes - enough for the magic-byte check. */
const pngBytes = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 0x00),
]);

const fakeStorage = {
  isConfigured: true,
  uploadProfileImage: jest.fn(),
  uploadProductImage: jest.fn(
    async (_buffer: Buffer, ownerId: string, index: number) => ({
      url: `https://cdn.revaluate.test/products/${ownerId}-${index}.png`,
      publicId: `smart-thrift-store/products/${ownerId}-${index}`,
    }),
  ),
  deleteImage: jest.fn(async () => undefined),
};

/** The 16 model inputs, without the listing name. */
const attributeSnapshot = (): Prisma.InputJsonValue => {
  const { name, ...inputs } = PRODUCT_INPUT_EXAMPLE;
  void name;
  return JSON.parse(JSON.stringify(inputs)) as Prisma.InputJsonValue;
};

const describeWithDatabase = hasTestDatabase ? describe : describe.skip;

describeWithDatabase('Dashboard (e2e)', () => {
  let app: INestApplication;
  let server: unknown;
  let prisma: PrismaService;
  let owner: { token: string; id: string };
  let other: { token: string; id: string };

  const signUp = async (email: string, fullName: string): Promise<{ token: string; id: string }> => {
    const registered = await request(server as never)
      .post(`${API}/auth/register`)
      .send({ fullName, email, password: PASSWORD, confirmPassword: PASSWORD })
      .expect(201);

    const session = await request(server as never)
      .post(`${API}/auth/login`)
      .send({ email, password: PASSWORD })
      .expect(200);

    return { token: session.body.data.accessToken, id: registered.body.data.user.id };
  };

  const createProduct = async (name: string, token = owner.token): Promise<{ id: string }> => {
    const response = await request(server as never)
      .post(`${API}/products`)
      .set('Authorization', `Bearer ${token}`)
      .field('payload', JSON.stringify({ ...PRODUCT_INPUT_EXAMPLE, name }))
      .attach('images', pngBytes, { filename: 'cover.png', contentType: 'image/png' })
      .expect(201);

    return response.body.data as { id: string };
  };

  const seedEvaluation = async (
    productId: string,
    userId: string,
    usageOutcome: string,
    priceCategory: string,
    evaluatedAt = new Date(),
  ): Promise<void> => {
    await prisma.evaluation.create({
      data: {
        productId,
        userId,
        usageOutcome,
        priceCategory,
        attributeSnapshot: attributeSnapshot(),
        evaluatedAt,
      },
    });
  };

  const summaryFor = async (token: string) => {
    const response = await request(server as never)
      .get(`${API}/dashboard/summary`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    return response.body.data as {
      totals: Record<string, number>;
      usageBreakdown: Array<{ usage: string; label: string; count: number }>;
      priceBreakdown: Array<{ priceCategory: string; label: string; count: number }>;
      recentProducts: Array<{ id: string; name: string; createdAt: string }>;
      recentEvaluations: Array<{
        id: string;
        productName: string;
        usage: string;
        usageLabel: string;
        evaluatedAt: string;
      }>;
    };
  };

  beforeAll(async () => {
    app = await createE2eApp((builder) =>
      builder.overrideProvider(CloudinaryService).useValue(fakeStorage),
    );
    server = app.getHttpServer();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    jest.clearAllMocks();
    owner = await signUp('nour@example.com', 'Nour Ahmed');
    other = await signUp('omar@example.com', 'Omar Said');
  });

  it('requires an access token', async () => {
    const response = await request(server as never).get(`${API}/dashboard/summary`).expect(401);

    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns zeros and empty lists for an account with no data', async () => {
    const summary = await summaryFor(owner.token);

    expect(summary.totals).toEqual({
      products: 0,
      evaluatedProducts: 0,
      usagePredictions: 0,
      exportPredictions: 0,
      recyclePredictions: 0,
    });
    expect(summary.usageBreakdown).toEqual([
      { usage: 'REUSE', label: 'Reuse', count: 0 },
      { usage: 'EXPORT', label: 'Export', count: 0 },
      { usage: 'RECYCLE', label: 'Recycle', count: 0 },
    ]);
    expect(summary.priceBreakdown).toEqual([
      { priceCategory: 'UNDER_50', label: 'Less than 50', count: 0 },
      { priceCategory: 'FROM_50_TO_100', label: '50–100', count: 0 },
      { priceCategory: 'FROM_100_TO_150', label: '100–150', count: 0 },
    ]);
    expect(summary.recentProducts).toEqual([]);
    expect(summary.recentEvaluations).toEqual([]);
  });

  it('aggregates the screenshot dataset for the caller', async () => {
    const products: Array<{ id: string }> = [];
    for (let index = 1; index <= 12; index += 1) {
      products.push(await createProduct(`Sample piece ${index}`));
    }

    // 9 evaluated products: usage 5/2/2, price 3/4/2 - the numbers on SCR-05.
    const plan: Array<[number, string, string]> = [
      [0, 'REUSE', 'UNDER_50'],
      [1, 'REUSE', 'UNDER_50'],
      [2, 'REUSE', 'UNDER_50'],
      [3, 'REUSE', 'FROM_50_TO_100'],
      [4, 'REUSE', 'FROM_50_TO_100'],
      [5, 'EXPORT', 'FROM_50_TO_100'],
      [6, 'EXPORT', 'FROM_50_TO_100'],
      [7, 'RECYCLE', 'FROM_100_TO_150'],
      [8, 'RECYCLE', 'FROM_100_TO_150'],
    ];
    for (const [index, usage, price] of plan) {
      await seedEvaluation(products[index].id, owner.id, usage, price);
    }

    const summary = await summaryFor(owner.token);

    expect(summary.totals).toEqual({
      products: 12,
      evaluatedProducts: 9,
      usagePredictions: 5,
      exportPredictions: 2,
      recyclePredictions: 2,
    });
    expect(summary.usageBreakdown).toEqual([
      { usage: 'REUSE', label: 'Reuse', count: 5 },
      { usage: 'EXPORT', label: 'Export', count: 2 },
      { usage: 'RECYCLE', label: 'Recycle', count: 2 },
    ]);
    expect(summary.priceBreakdown).toEqual([
      { priceCategory: 'UNDER_50', label: 'Less than 50', count: 3 },
      { priceCategory: 'FROM_50_TO_100', label: '50–100', count: 4 },
      { priceCategory: 'FROM_100_TO_150', label: '100–150', count: 2 },
    ]);
    expect(summary.recentProducts).toHaveLength(3);
    expect(summary.recentEvaluations).toHaveLength(3);

    // The invariant SCR-05 visually promises.
    const usageSum = summary.usageBreakdown.reduce((total, entry) => total + entry.count, 0);
    const priceSum = summary.priceBreakdown.reduce((total, entry) => total + entry.count, 0);
    expect(usageSum).toBe(summary.totals.evaluatedProducts);
    expect(priceSum).toBe(summary.totals.evaluatedProducts);
  });

  it('returns the three newest products and evaluations, newest first', async () => {
    const first = await createProduct('First item');
    const second = await createProduct('Second item');
    const third = await createProduct('Third item');
    const fourth = await createProduct('Fourth item');

    const createdAt = ['2026-12-01T10:00:00Z', '2026-12-01T10:01:00Z', '2026-12-01T10:02:00Z', '2026-12-01T10:03:00Z'];
    for (const [index, product] of [first, second, third, fourth].entries()) {
      await prisma.product.update({
        where: { id: product.id },
        data: { createdAt: new Date(createdAt[index]) },
      });
    }

    await seedEvaluation(first.id, owner.id, 'REUSE', 'UNDER_50', new Date('2026-12-02T09:00:00Z'));
    await seedEvaluation(second.id, owner.id, 'EXPORT', 'FROM_50_TO_100', new Date('2026-12-02T09:01:00Z'));
    await seedEvaluation(third.id, owner.id, 'RECYCLE', 'FROM_100_TO_150', new Date('2026-12-02T09:02:00Z'));
    await seedEvaluation(fourth.id, owner.id, 'REUSE', 'UNDER_50', new Date('2026-12-02T09:03:00Z'));

    const summary = await summaryFor(owner.token);

    expect(summary.recentProducts.map((product) => product.name)).toEqual([
      'Fourth item',
      'Third item',
      'Second item',
    ]);
    expect(summary.recentEvaluations.map((evaluation) => evaluation.productName)).toEqual([
      'Fourth item',
      'Third item',
      'Second item',
    ]);
    expect(summary.recentEvaluations[0]).toMatchObject({
      usage: 'REUSE',
      usageLabel: 'Reuse',
      evaluatedAt: '2026-12-02T09:03:00.000Z',
    });
  });

  it('never includes another member\'s products or evaluations', async () => {
    const product = await createProduct('Owned item');
    await seedEvaluation(product.id, owner.id, 'REUSE', 'UNDER_50');

    const theirs = await summaryFor(other.token);
    expect(theirs.totals).toEqual({
      products: 0,
      evaluatedProducts: 0,
      usagePredictions: 0,
      exportPredictions: 0,
      recyclePredictions: 0,
    });
    expect(theirs.recentProducts).toEqual([]);
    expect(theirs.recentEvaluations).toEqual([]);

    const mine = await summaryFor(owner.token);
    expect(mine.totals.products).toBe(1);
    expect(mine.totals.evaluatedProducts).toBe(1);
    expect(mine.recentProducts).toHaveLength(1);
    expect(mine.recentEvaluations).toHaveLength(1);
  });

  it('drops every figure when an evaluated product is deleted', async () => {
    const reuse = await createProduct('Reuse item');
    const exported = await createProduct('Export item');
    const recycled = await createProduct('Recycle item');
    await seedEvaluation(reuse.id, owner.id, 'REUSE', 'UNDER_50');
    await seedEvaluation(exported.id, owner.id, 'EXPORT', 'FROM_50_TO_100');
    await seedEvaluation(recycled.id, owner.id, 'RECYCLE', 'FROM_100_TO_150');

    await request(server as never)
      .delete(`${API}/products/${reuse.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .expect(204);

    const summary = await summaryFor(owner.token);

    expect(summary.totals).toEqual({
      products: 2,
      evaluatedProducts: 2,
      usagePredictions: 0,
      exportPredictions: 1,
      recyclePredictions: 1,
    });
    expect(summary.priceBreakdown).toEqual([
      { priceCategory: 'UNDER_50', label: 'Less than 50', count: 0 },
      { priceCategory: 'FROM_50_TO_100', label: '50–100', count: 1 },
      { priceCategory: 'FROM_100_TO_150', label: '100–150', count: 1 },
    ]);
  });

  it('does not count a re-saved evaluation twice', async () => {
    const product = await createProduct('Repeat item');
    await seedEvaluation(product.id, owner.id, 'REUSE', 'UNDER_50');

    // Same semantics as Save Evaluation: one row per product, replaced in place.
    await prisma.evaluation.upsert({
      where: { productId: product.id },
      create: {
        productId: product.id,
        userId: owner.id,
        usageOutcome: 'EXPORT',
        priceCategory: 'FROM_100_TO_150',
        attributeSnapshot: attributeSnapshot(),
      },
      update: {
        usageOutcome: 'EXPORT',
        priceCategory: 'FROM_100_TO_150',
        attributeSnapshot: attributeSnapshot(),
        evaluatedAt: new Date(),
      },
    });

    const summary = await summaryFor(owner.token);

    expect(summary.totals).toMatchObject({
      products: 1,
      evaluatedProducts: 1,
      usagePredictions: 0,
      exportPredictions: 1,
      recyclePredictions: 0,
    });
  });
});
