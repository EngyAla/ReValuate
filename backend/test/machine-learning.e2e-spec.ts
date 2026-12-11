import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { CloudinaryService } from '../src/cloudinary/cloudinary.service';
import { PRODUCT_INPUT_EXAMPLE } from '../src/products/dto/create-product.dto';
import type { Prisma } from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import { createE2eApp, hasTestDatabase, resetDatabase } from './helpers/test-app';

const API = '/api/v1';
const PASSWORD = 'Thrift2026';
const PRICE_CODES = ['UNDER_50', 'FROM_50_TO_100', 'FROM_100_TO_150'];
const USAGE_CODES = ['REUSE', 'EXPORT', 'RECYCLE'];

/** Bodies captured from the deployed Space on 2026-12-07. */
const PRICE_BODY = {
  predicted_price_range: '50-100',
  probabilities: { '100-150': 0.26, '50-100': 0.43, '<50': 0.31 },
};
const USAGE_BODY = {
  predicted_usage: 'Reuse',
  probabilities: { Export: 0.0367, Recycle: 0.06, Reuse: 0.9033 },
};

/** The 16 model inputs, exactly as the API returns them. */
const MODEL_INPUTS: Record<string, unknown> = { ...PRODUCT_INPUT_EXAMPLE };
delete MODEL_INPUTS.name;

/** The same values under the upstream field names (`styleholes`). */
const UPSTREAM_PAYLOAD: Record<string, unknown> = { ...MODEL_INPUTS };
delete UPSTREAM_PAYLOAD.styleHoles;
UPSTREAM_PAYLOAD.styleholes = false;

const pngBytes = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 0x00),
]);

/** Only the storage provider is replaced; guards, pipes, filters and Prisma stay real. */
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

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

/**
 * Answers the two upstream paths from a route table. A missing route rejects
 * the way a dead socket does, which is what a real outage looks like here.
 */
const stubUpstream = (
  routes: Partial<Record<'price' | 'usage', () => Response>>,
): jest.SpyInstance =>
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (input: Parameters<typeof fetch>[0]) => {
    const model = String(input).endsWith('/predict/price') ? 'price' : 'usage';
    const handler = routes[model];
    if (!handler) {
      throw new TypeError('fetch failed');
    }
    return handler();
  });

const signUp = async (
  server: unknown,
  email: string,
  fullName: string,
): Promise<{ token: string; id: string }> => {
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

const createProduct = async (
  server: unknown,
  token: string,
  overrides: Record<string, unknown> = {},
): Promise<Record<string, unknown>> => {
  const response = await request(server as never)
    .post(`${API}/products`)
    .set('Authorization', `Bearer ${token}`)
    .field('payload', JSON.stringify({ ...PRODUCT_INPUT_EXAMPLE, ...overrides }))
    .attach('images', pngBytes, { filename: 'cover.png', contentType: 'image/png' })
    .expect(201);

  return response.body.data as Record<string, unknown>;
};

const authorize = (server: unknown, token: string) => ({
  get: (path: string) =>
    request(server as never).get(`${API}${path}`).set('Authorization', `Bearer ${token}`),
  post: (path: string) =>
    request(server as never).post(`${API}${path}`).set('Authorization', `Bearer ${token}`),
  patch: (path: string) =>
    request(server as never).patch(`${API}${path}`).set('Authorization', `Bearer ${token}`),
});

const describeWithDatabase = hasTestDatabase ? describe : describe.skip;

describeWithDatabase('Machine learning (e2e)', () => {
  let app: INestApplication;
  let server: unknown;
  let prisma: PrismaService;
  let owner: { token: string; id: string };
  let other: { token: string; id: string };
  let productId: string;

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
    owner = await signUp(server, 'nour@example.com', 'Nour Ahmed');
    other = await signUp(server, 'omar@example.com', 'Omar Said');
    const product = await createProduct(server, owner.token);
    productId = product.id as string;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('owner-only access', () => {
    it('rejects anonymous predictions and saves', async () => {
      await request(server as never).post(`${API}/products/${productId}/predictions/price`).expect(401);
      await request(server as never).post(`${API}/products/${productId}/evaluations`).expect(401);
      await request(server as never).get(`${API}/evaluations`).expect(401);
    });

    it('answers FORBIDDEN when another member predicts or saves', async () => {
      const asOther = authorize(server, other.token);

      for (const path of [
        `/products/${productId}/predictions/price`,
        `/products/${productId}/predictions/usage`,
        `/products/${productId}/predictions`,
        `/products/${productId}/evaluations`,
      ]) {
        const response = await asOther.post(path).expect(403);
        expect(response.body.error.code).toBe('FORBIDDEN');
      }
    });

    it('answers PRODUCT_NOT_FOUND for an unknown product', async () => {
      const missing = '99999999-9999-4999-8999-999999999999';
      const response = await authorize(server, owner.token)
        .post(`/products/${missing}/predictions/price`)
        .expect(404);

      expect(response.body.error.code).toBe('PRODUCT_NOT_FOUND');
    });

    it('rejects a malformed product id before calling anything', async () => {
      const response = await authorize(server, owner.token)
        .post('/products/not-a-uuid/predictions/price')
        .expect(400);

      // ParseUUIDPipe raises a plain BadRequestException, not a DTO validation
      // failure; the filter keeps the distinction.
      expect(response.body.error.code).toBe('BAD_REQUEST');
    });
  });

  describe('predictions', () => {
    it('forwards exactly the 16 inputs to /predict/price and maps the answer', async () => {
      const fetchSpy = stubUpstream({ price: () => jsonResponse(PRICE_BODY) });

      const response = await authorize(server, owner.token)
        .post(`/products/${productId}/predictions/price`)
        .expect(200);

      const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(url.endsWith('/predict/price')).toBe(true);
      const sent = JSON.parse(init.body as string) as Record<string, unknown>;
      expect(Object.keys(sent)).toHaveLength(16);
      expect(sent).toEqual(UPSTREAM_PAYLOAD);
      expect(sent).not.toHaveProperty('name');
      expect(sent).not.toHaveProperty('styleHoles');

      expect(response.body.data).toMatchObject({
        productId,
        attributes: MODEL_INPUTS,
        price: {
          priceCategory: 'FROM_50_TO_100',
          priceCategoryLabel: '50–100',
        },
      });
      expect(response.body.data.price.probabilities).toHaveLength(3);
    });

    it('maps the usage answer with its capitalised probability keys', async () => {
      stubUpstream({ usage: () => jsonResponse(USAGE_BODY) });

      const response = await authorize(server, owner.token)
        .post(`/products/${productId}/predictions/usage`)
        .expect(200);

      expect(response.body.data.usage).toEqual({
        usageOutcome: 'REUSE',
        usageOutcomeLabel: 'Reuse',
        probabilities: [
          { value: 'REUSE', label: 'Reuse', probability: 0.9033 },
          { value: 'EXPORT', label: 'Export', probability: 0.0367 },
          { value: 'RECYCLE', label: 'Recycle', probability: 0.06 },
        ],
      });
    });

    it('returns both results from one call', async () => {
      stubUpstream({
        price: () => jsonResponse(PRICE_BODY),
        usage: () => jsonResponse(USAGE_BODY),
      });

      const response = await authorize(server, owner.token)
        .post(`/products/${productId}/predictions`)
        .expect(200);

      expect(response.body.data.price.priceCategory).toBe('FROM_50_TO_100');
      expect(response.body.data.usage.usageOutcome).toBe('REUSE');
    });

    it('maps an upstream outage to 502 ML_UNAVAILABLE', async () => {
      stubUpstream({ price: () => jsonResponse({ detail: 'boom' }, 500) });

      const response = await authorize(server, owner.token)
        .post(`/products/${productId}/predictions/price`)
        .expect(502);

      expect(response.body.error.code).toBe('ML_UNAVAILABLE');
    });

    it('maps an unknown label to 502 ML_INVALID_RESPONSE', async () => {
      stubUpstream({
        price: () => jsonResponse({ predicted_price_range: '200-300', probabilities: {} }),
      });

      const response = await authorize(server, owner.token)
        .post(`/products/${productId}/predictions/price`)
        .expect(502);

      expect(response.body.error.code).toBe('ML_INVALID_RESPONSE');
    });

    it('refuses to return a half-result as 502 ML_PARTIAL_FAILURE', async () => {
      stubUpstream({ price: () => jsonResponse(PRICE_BODY) });

      const response = await authorize(server, owner.token)
        .post(`/products/${productId}/predictions`)
        .expect(502);

      expect(response.body.error.code).toBe('ML_PARTIAL_FAILURE');
      expect(response.body.error.details).toEqual([
        {
          field: 'usage',
          message: 'ML_UNAVAILABLE: the usage model did not return a usable result',
        },
      ]);
      expect(response.body.data).toBeUndefined();
    });
  });

  describe('evaluations', () => {
    it('saves both results with the snapshot that produced them', async () => {
      stubUpstream({
        price: () => jsonResponse(PRICE_BODY),
        usage: () => jsonResponse(USAGE_BODY),
      });

      const response = await authorize(server, owner.token)
        .post(`/products/${productId}/evaluations`)
        .expect(201);

      expect(response.body.data).toMatchObject({
        product: { id: productId, name: 'Vintage denim jacket' },
        priceCategory: 'FROM_50_TO_100',
        usageOutcome: 'REUSE',
        attributeSnapshot: MODEL_INPUTS,
        attributeLabels: { colors: 'Black, White', styleHoles: 'No', condition: '4' },
        isStale: false,
      });

      const rows = await prisma.evaluation.findMany({ where: { productId } });
      expect(rows).toHaveLength(1);
      expect(rows[0].userId).toBe(owner.id);
      expect(rows[0].attributeSnapshot).toEqual(MODEL_INPUTS);
    });

    it('replaces the previous evaluation instead of adding a second one', async () => {
      stubUpstream({
        price: () => jsonResponse(PRICE_BODY),
        usage: () => jsonResponse(USAGE_BODY),
      });
      const asOwner = authorize(server, owner.token);

      const first = await asOwner.post(`/products/${productId}/evaluations`).expect(201);
      const second = await asOwner.post(`/products/${productId}/evaluations`).expect(201);

      expect(second.body.data.id).toBe(first.body.data.id);
      const rows = await prisma.evaluation.findMany({ where: { productId } });
      expect(rows).toHaveLength(1);
    });

    it('lists only the caller own evaluations, newest first', async () => {
      const otherProduct = await createProduct(server, other.token, { name: 'Omar jacket' });
      await prisma.evaluation.createMany({
        data: [
          {
            productId,
            userId: owner.id,
            priceCategory: 'FROM_50_TO_100',
            usageOutcome: 'REUSE',
            attributeSnapshot: MODEL_INPUTS as unknown as Prisma.InputJsonValue,
            evaluatedAt: new Date('2026-12-07T09:00:00.000Z'),
          },
          {
            productId: otherProduct.id as string,
            userId: other.id,
            priceCategory: 'UNDER_50',
            usageOutcome: 'RECYCLE',
            attributeSnapshot: MODEL_INPUTS as unknown as Prisma.InputJsonValue,
            evaluatedAt: new Date('2026-12-07T09:10:00.000Z'),
          },
        ],
      });

      const response = await authorize(server, owner.token).get('/evaluations').expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0]).toMatchObject({
        product: { id: productId },
        priceCategoryLabel: '50–100',
        usageOutcomeLabel: 'Reuse',
      });
      expect(response.body.meta).toMatchObject({
        page: 1,
        pageSize: 10,
        total: 1,
        totalPages: 1,
      });
    });

    it('filters by price category and usage and rejects unknown values', async () => {
      await prisma.evaluation.create({
        data: {
          productId,
          userId: owner.id,
          priceCategory: 'UNDER_50',
          usageOutcome: 'RECYCLE',
          attributeSnapshot: MODEL_INPUTS as unknown as Prisma.InputJsonValue,
        },
      });

      const matching = await authorize(server, owner.token)
        .get('/evaluations?priceCategory=UNDER_50&usage=RECYCLE')
        .expect(200);
      expect(matching.body.data).toHaveLength(1);

      const empty = await authorize(server, owner.token)
        .get('/evaluations?priceCategory=FROM_100_TO_150')
        .expect(200);
      expect(empty.body.data).toHaveLength(0);
      expect(empty.body.meta.total).toBe(0);

      const invalid = await authorize(server, owner.token)
        .get('/evaluations?usage=BURN')
        .expect(400);
      expect(invalid.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('returns the classification-time snapshot and flags a later edit as stale', async () => {
      await prisma.evaluation.create({
        data: {
          productId,
          userId: owner.id,
          priceCategory: 'FROM_50_TO_100',
          usageOutcome: 'REUSE',
          attributeSnapshot: MODEL_INPUTS as unknown as Prisma.InputJsonValue,
        },
      });
      const asOwner = authorize(server, owner.token);

      const listed = await asOwner.get('/evaluations').expect(200);
      const id = listed.body.data[0].id as string;
      const detail = await asOwner.get(`/evaluations/${id}`).expect(200);
      expect(detail.body.data.attributeSnapshot).toEqual(MODEL_INPUTS);

      await asOwner.patch(`/products/${productId}`).send({ condition: 2 }).expect(200);

      const stale = await asOwner.get(`/evaluations/${id}`).expect(200);
      expect(stale.body.data.isStale).toBe(true);
      expect(stale.body.data.attributeSnapshot.condition).toBe(4);
      expect(stale.body.data.attributeLabels.condition).toBe('4');
    });

    it('hides another member evaluation behind EVALUATION_NOT_FOUND', async () => {
      const saved = await prisma.evaluation.create({
        data: {
          productId,
          userId: owner.id,
          priceCategory: 'FROM_50_TO_100',
          usageOutcome: 'REUSE',
          attributeSnapshot: MODEL_INPUTS as unknown as Prisma.InputJsonValue,
        },
      });

      const response = await authorize(server, other.token)
        .get(`/evaluations/${saved.id}`)
        .expect(404);

      expect(response.body.error.code).toBe('EVALUATION_NOT_FOUND');
    });
  });

  const describeReal = process.env.SKIP_REAL_ML === 'true' ? describe.skip : describe;

  describeReal('real inference service (network)', () => {
    it(
      'predicts a price category from the deployed model',
      async () => {
        const response = await authorize(server, owner.token)
          .post(`/products/${productId}/predictions/price`)
          .expect(200);

        expect(PRICE_CODES).toContain(response.body.data.price.priceCategory);
        expect(response.body.data.price.probabilities).toHaveLength(3);
      },
      60_000,
    );

    it(
      'predicts a circular usage outcome from the deployed model',
      async () => {
        const response = await authorize(server, owner.token)
          .post(`/products/${productId}/predictions/usage`)
          .expect(200);

        expect(USAGE_CODES).toContain(response.body.data.usage.usageOutcome);
      },
      60_000,
    );

    it(
      'returns both results from the deployed models',
      async () => {
        const response = await authorize(server, owner.token)
          .post(`/products/${productId}/predictions`)
          .expect(200);

        expect(PRICE_CODES).toContain(response.body.data.price.priceCategory);
        expect(USAGE_CODES).toContain(response.body.data.usage.usageOutcome);
      },
      90_000,
    );

    it(
      'saves a real evaluation and exposes it in the history',
      async () => {
        const asOwner = authorize(server, owner.token);

        const saved = await asOwner.post(`/products/${productId}/evaluations`).expect(201);
        expect(PRICE_CODES).toContain(saved.body.data.priceCategory);
        expect(USAGE_CODES).toContain(saved.body.data.usageOutcome);
        expect(saved.body.data.attributeSnapshot).toEqual(MODEL_INPUTS);

        const history = await asOwner.get('/evaluations').expect(200);
        expect(history.body.data).toHaveLength(1);

        const detail = await asOwner
          .get(`/evaluations/${saved.body.data.id as string}`)
          .expect(200);
        expect(detail.body.data.isStale).toBe(false);
      },
      90_000,
    );
  });
});

/**
 * A 20s timeout is the production default; this app boots with the smallest
 * accepted value (1s) so the end-to-end mapping to 504 stays fast.
 */
describeWithDatabase('Machine learning timeout (e2e)', () => {
  let app: INestApplication;
  let server: unknown;
  const previousTimeout = process.env.ML_TIMEOUT_MS;

  beforeAll(async () => {
    process.env.ML_TIMEOUT_MS = '1000';
    app = await createE2eApp((builder) =>
      builder.overrideProvider(CloudinaryService).useValue(fakeStorage),
    );
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
    if (previousTimeout === undefined) {
      delete process.env.ML_TIMEOUT_MS;
    } else {
      process.env.ML_TIMEOUT_MS = previousTimeout;
    }
  });

  it('maps an unanswered upstream call to 504 ML_TIMEOUT', async () => {
    const prisma = app.get(PrismaService);
    await resetDatabase(prisma);
    const ownerUser = await signUp(server, 'timeout@example.com', 'Timeout Owner');
    const product = await createProduct(server, ownerUser.token);

    jest.spyOn(globalThis, 'fetch').mockImplementation(
      (_input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );

    const response = await authorize(server, ownerUser.token)
      .post(`/products/${product.id as string}/predictions/price`)
      .expect(504);

    expect(response.body.error.code).toBe('ML_TIMEOUT');
    jest.restoreAllMocks();
  });
});
