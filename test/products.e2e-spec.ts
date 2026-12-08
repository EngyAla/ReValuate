import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { CloudinaryService } from '../src/cloudinary/cloudinary.service';
import { PRODUCT_BRANDS, PRODUCT_TYPES } from '../src/catalog/catalog.constants';
import { PRODUCT_INPUT_EXAMPLE } from '../src/products/dto/create-product.dto';
import { PrismaService } from '../src/prisma/prisma.service';
import { createE2eApp, hasTestDatabase, resetDatabase } from './helpers/test-app';

const API = '/api/v1';
const PASSWORD = 'Thrift2026';

/** Real PNG signature followed by filler bytes - enough for the magic-byte check. */
const pngBytes = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 0x00),
]);

const pngFile = (name = 'cover.png') => ({
  buffer: pngBytes,
  filename: name,
  contentType: 'image/png',
});

/**
 * The storage provider is the only layer that is replaced: everything else
 * (guards, pipes, filter, Prisma, migrations) is the production graph.
 */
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

const describeWithDatabase = hasTestDatabase ? describe : describe.skip;

describeWithDatabase('Products (e2e)', () => {
  let app: INestApplication;
  let server: unknown;
  let prisma: PrismaService;
  let owner: { token: string; id: string };
  let other: { token: string; id: string };

  const signUp = async (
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

  const multipartCreate = (token: string, payload: unknown, files = [pngFile()]) => {
    let agent = request(server as never)
      .post(`${API}/products`)
      .set('Authorization', `Bearer ${token}`)
      .field('payload', typeof payload === 'string' ? payload : JSON.stringify(payload));

    for (const file of files) {
      agent = agent.attach('images', file.buffer, {
        filename: file.filename,
        contentType: file.contentType,
      });
    }

    return agent;
  };

  const createOk = async (overrides: Record<string, unknown> = {}, token = owner.token) => {
    const response = await multipartCreate(token, {
      ...PRODUCT_INPUT_EXAMPLE,
      ...overrides,
    }).expect(201);

    return response.body.data as Record<string, unknown>;
  };

  const asOwner = () => ({
    get: (path: string) =>
      request(server as never).get(`${API}${path}`).set('Authorization', `Bearer ${owner.token}`),
    patch: (path: string) =>
      request(server as never).patch(`${API}${path}`).set('Authorization', `Bearer ${owner.token}`),
    delete: (path: string) =>
      request(server as never).delete(`${API}${path}`).set('Authorization', `Bearer ${owner.token}`),
  });

  const asOther = () => ({
    patch: (path: string) =>
      request(server as never).patch(`${API}${path}`).set('Authorization', `Bearer ${other.token}`),
    delete: (path: string) =>
      request(server as never).delete(`${API}${path}`).set('Authorization', `Bearer ${other.token}`),
  });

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

  describe('GET /catalog/options', () => {
    it('is public and returns the exact dataset vocabularies', async () => {
      const response = await request(server as never).get(`${API}/catalog/options`).expect(200);

      expect(response.body.data.brand).toHaveLength(PRODUCT_BRANDS.length);
      expect(response.body.data.type).toHaveLength(PRODUCT_TYPES.length);
      expect(response.body.data.brand.map((option: { value: string }) => option.value)).toEqual([
        ...PRODUCT_BRANDS,
      ]);
      expect(response.body.data.condition.map((option: { value: number }) => option.value)).toEqual(
        [1, 2, 3, 4, 5],
      );
      expect(
        response.body.data.styleHoles.map((option: { value: boolean }) => option.value),
      ).toEqual([true, false]);
    });
  });

  describe('authentication', () => {
    it('rejects an anonymous catalog request', async () => {
      const response = await request(server as never).get(`${API}/products`).expect(401);

      expect(response.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('rejects an anonymous create', async () => {
      await request(server as never)
        .post(`${API}/products`)
        .field('payload', JSON.stringify(PRODUCT_INPUT_EXAMPLE))
        .attach('images', pngBytes, { filename: 'cover.png', contentType: 'image/png' })
        .expect(401);
    });
  });

  describe('POST /products', () => {
    it('stores the 16 attributes and the photo', async () => {
      const created = await createOk();
      // `name` is listing metadata: it is returned next to the inputs, never inside them.
      const { name: listingName, ...modelInputs } = PRODUCT_INPUT_EXAMPLE;

      expect(created).toMatchObject({
        name: listingName,
        isOwner: true,
        imageCount: 1,
        coverImageUrl: `https://cdn.revaluate.test/products/${owner.id}-0.png`,
      });
      expect(created.attributes).toEqual(modelInputs);
      expect(created.attributes).not.toHaveProperty('name');
      expect(created.seller).toMatchObject({ id: owner.id, displayName: 'Nour A.' });
      expect(created.latestEvaluation).toBeNull();

      const stored = await prisma.product.findUnique({
        where: { id: created.id as string },
        include: { images: true },
      });

      expect(stored).not.toBeNull();
      expect(stored?.ownerId).toBe(owner.id);
      expect(stored?.colors).toEqual(['Black', 'White']);
      expect(stored?.cut).toEqual(['Regular', 'C-Collar']);
      expect(stored?.styleHoles).toBe(false);
      expect(stored?.condition).toBe(4);
      expect(stored?.pilling).toBe(5);
      expect(stored?.images).toHaveLength(1);
      expect(stored?.images[0].publicId).toBe(`smart-thrift-store/products/${owner.id}-0`);
    });

    it('keeps the upload order so the first photo is the cover', async () => {
      const created = await createOk({}, owner.token);
      expect(created.imageCount).toBe(1);

      const second = await multipartCreate(owner.token, PRODUCT_INPUT_EXAMPLE, [
        pngFile('front.png'),
        pngFile('back.png'),
      ]).expect(201);

      expect(second.body.data.images.map((image: { sortOrder: number }) => image.sortOrder)).toEqual(
        [0, 1],
      );
      expect(second.body.data.coverImageUrl).toBe(
        `https://cdn.revaluate.test/products/${owner.id}-0.png`,
      );
    });

    it('rejects a missing required attribute', async () => {
      const { material, ...withoutMaterial } = PRODUCT_INPUT_EXAMPLE;
      void material;

      const response = await multipartCreate(owner.token, withoutMaterial).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
      expect(response.body.error.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'material' })]),
      );
    });

    it('rejects values outside the dataset', async () => {
      const response = await multipartCreate(owner.token, {
        ...PRODUCT_INPUT_EXAMPLE,
        brand: 'Aliens',
      }).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
      expect(response.body.error.details[0].field).toBe('brand');
    });

    it('rejects a comma separated colours string', async () => {
      const response = await multipartCreate(owner.token, {
        ...PRODUCT_INPUT_EXAMPLE,
        colors: 'Black,White',
      }).expect(400);

      expect(response.body.error.details[0].field).toBe('colors');
    });

    it('rejects styleHoles as a string', async () => {
      const response = await multipartCreate(owner.token, {
        ...PRODUCT_INPUT_EXAMPLE,
        styleHoles: 'false',
      }).expect(400);

      expect(response.body.error.details[0].field).toBe('styleHoles');
    });

    it('rejects a condition outside 1..5', async () => {
      const response = await multipartCreate(owner.token, {
        ...PRODUCT_INPUT_EXAMPLE,
        condition: 6,
      }).expect(400);

      expect(response.body.error.details[0].field).toBe('condition');
    });

    it('ignores nothing - a client supplied ownerId is rejected', async () => {
      const response = await multipartCreate(owner.token, {
        ...PRODUCT_INPUT_EXAMPLE,
        ownerId: other.id,
      }).expect(400);

      expect(response.body.error.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'ownerId' })]),
      );
      await expect(prisma.product.count()).resolves.toBe(0);
    });

    it('rejects a payload that is not JSON', async () => {
      const response = await multipartCreate(owner.token, 'not-json').expect(400);

      expect(response.body.error.code).toBe('BAD_REQUEST');
      expect(response.body.error.message).toContain('payload must be a valid JSON object');
    });

    it('requires at least one photo', async () => {
      const response = await multipartCreate(owner.token, PRODUCT_INPUT_EXAMPLE, []).expect(400);

      expect(response.body.error.code).toBe('PRODUCT_IMAGE_REQUIRED');
      await expect(prisma.product.count()).resolves.toBe(0);
    });

    it('rejects more than six photos', async () => {
      const response = await multipartCreate(
        owner.token,
        PRODUCT_INPUT_EXAMPLE,
        Array.from({ length: 7 }, (_, index) => pngFile(`photo-${index}.png`)),
      ).expect(400);

      expect(response.body.error.code).toBe('IMAGE_LIMIT_REACHED');
      expect(fakeStorage.uploadProductImage).not.toHaveBeenCalled();
    });

    it('rejects a file whose bytes are not an image', async () => {
      const response = await multipartCreate(owner.token, PRODUCT_INPUT_EXAMPLE, [
        {
          buffer: Buffer.from('this is definitely not a photo'),
          filename: 'notes.png',
          contentType: 'image/png',
        },
      ]).expect(415);

      expect(response.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
      await expect(prisma.product.count()).resolves.toBe(0);
    });

    it('rejects a declared type that is not allowed', async () => {
      const response = await multipartCreate(owner.token, PRODUCT_INPUT_EXAMPLE, [
        { buffer: Buffer.from('%PDF-1.4 fake'), filename: 'file.pdf', contentType: 'application/pdf' },
      ]).expect(415);

      expect(response.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    });
  });

  describe('GET /products', () => {
    it('lists other members\' products and flags ownership', async () => {
      await createOk();

      const mine = await asOwner().get('/products').expect(200);
      const theirs = await request(server as never)
        .get(`${API}/products`)
        .set('Authorization', `Bearer ${other.token}`)
        .expect(200);

      expect(mine.body.data).toHaveLength(1);
      expect(mine.body.data[0].isOwner).toBe(true);
      expect(theirs.body.data[0].isOwner).toBe(false);
      expect(theirs.body.meta).toMatchObject({ page: 1, pageSize: 12, total: 1, totalPages: 1 });
    });

    /**
     * Discovery is platform-wide: the screenshots show pieces from every seller,
     * so the catalog must never be narrowed to the caller's own listings.
     */
    it('discovers every seller\'s products, not just the caller\'s', async () => {
      const mine = await createOk();
      const theirs = await createOk(
        { name: 'Wool coat', category: 'Men', type: 'Outerwear' },
        other.token,
      );

      const visitor = await signUp('sara@example.com', 'Sara Mostafa');
      const page = await request(server as never)
        .get(`${API}/products`)
        .set('Authorization', `Bearer ${visitor.token}`)
        .expect(200);

      expect(page.body.meta.total).toBe(2);
      expect(page.body.data.map((card: { id: string }) => card.id)).toEqual(
        expect.arrayContaining([mine.id, theirs.id]),
      );
      expect(
        page.body.data.map((card: { seller: { id: string } }) => card.seller.id).sort(),
      ).toEqual([owner.id, other.id].sort());
      expect(
        page.body.data.every((card: { isOwner: boolean }) => card.isOwner === false),
      ).toBe(true);
    });

    it('searches and filters across every seller', async () => {
      await createOk();
      await createOk(
        { name: 'Wool coat', category: 'Men', type: 'Outerwear', brand: 'Lindex' },
        other.token,
      );

      const visitor = await signUp('sara@example.com', 'Sara Mostafa');
      const asVisitor = (path: string) =>
        request(server as never).get(`${API}${path}`).set('Authorization', `Bearer ${visitor.token}`);

      const search = await asVisitor('/products?q=wool').expect(200);
      expect(search.body.data).toHaveLength(1);
      expect(search.body.data[0].name).toBe('Wool coat');
      expect(search.body.data[0].seller.id).toBe(other.id);

      const filtered = await asVisitor('/products?category=Men&brand=Lindex').expect(200);
      expect(filtered.body.data.map((card: { name: string }) => card.name)).toEqual(['Wool coat']);
      expect(filtered.body.meta.appliedFilters).toMatchObject({
        category: ['Men'],
        brand: ['Lindex'],
      });
    });

    it('opens another seller\'s product detail', async () => {
      const theirs = await createOk(
        { name: 'Wool coat', category: 'Men', type: 'Outerwear' },
        other.token,
      );
      const visitor = await signUp('sara@example.com', 'Sara Mostafa');

      const detail = await request(server as never)
        .get(`${API}/products/${theirs.id as string}`)
        .set('Authorization', `Bearer ${visitor.token}`)
        .expect(200);

      expect(detail.body.data.name).toBe('Wool coat');
      expect(detail.body.data.isOwner).toBe(false);
      expect(detail.body.data.seller).toMatchObject({
        id: other.id,
        fullName: 'Omar Said',
        displayName: 'Omar S.',
      });
      expect(detail.body.data.images).toHaveLength(1);
    });

    it('exposes only the public seller fields', async () => {
      const theirs = await createOk({}, other.token);
      const visitor = await signUp('sara@example.com', 'Sara Mostafa');

      const page = await request(server as never)
        .get(`${API}/products`)
        .set('Authorization', `Bearer ${visitor.token}`)
        .expect(200);
      const detail = await request(server as never)
        .get(`${API}/products/${theirs.id as string}`)
        .set('Authorization', `Bearer ${visitor.token}`)
        .expect(200);

      expect(Object.keys(page.body.data[0].seller).sort()).toEqual([
        'city',
        'displayName',
        'fullName',
        'id',
        'profileImageUrl',
      ]);
      for (const body of [page.body, detail.body]) {
        expect(JSON.stringify(body)).not.toMatch(/omar@example\.com|hashedPassword|passwordHash|refreshToken/i);
      }
    });

    it('filters by category, condition and free text', async () => {
      await createOk();
      await createOk({ name: 'Wool coat', category: 'Men', type: 'Outerwear', condition: 5 });

      const ladies = await asOwner().get('/products?category=Ladies').expect(200);
      expect(ladies.body.data).toHaveLength(1);
      expect(ladies.body.data[0].attributes.category).toBe('Ladies');
      expect(ladies.body.meta.appliedFilters.category).toEqual(['Ladies']);

      const highCondition = await asOwner().get('/products?condition=5').expect(200);
      expect(highCondition.body.data).toHaveLength(1);
      expect(highCondition.body.data[0].attributes.condition).toBe(5);

      const search = await asOwner().get('/products?q=wool').expect(200);
      expect(search.body.data).toHaveLength(1);
      expect(search.body.data[0].name).toBe('Wool coat');

      const both = await asOwner().get('/products?category=Ladies,Men').expect(200);
      expect(both.body.data).toHaveLength(2);
    });

    it('rejects unknown facet values', async () => {
      const response = await asOwner().get('/products?category=Robots').expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('rejects an out-of-range condition facet', async () => {
      await asOwner().get('/products?condition=9').expect(400);
    });

    it('paginates', async () => {
      await createOk();
      await createOk();
      await createOk();

      const first = await asOwner().get('/products?page=1&pageSize=2').expect(200);
      const second = await asOwner().get('/products?page=2&pageSize=2').expect(200);

      expect(first.body.data).toHaveLength(2);
      expect(first.body.meta).toMatchObject({ total: 3, totalPages: 2 });
      expect(second.body.data).toHaveLength(1);
    });

    it('keeps pagination stable when products share a createdAt', async () => {
      const created = [
        await createOk({ name: 'Alpha coat' }),
        await createOk({ name: 'Beta coat' }),
        await createOk({ name: 'Gamma coat' }),
      ];
      const sameMoment = new Date('2026-12-01T10:00:00.000Z');
      await prisma.product.updateMany({
        where: { id: { in: created.map((row) => row.id as string) } },
        data: { createdAt: sameMoment },
      });

      const pages = await Promise.all(
        [1, 2, 3].map((page) => asOwner().get(`/products?page=${page}&pageSize=1`).expect(200)),
      );
      const ids = pages.flatMap((page) =>
        page.body.data.map((row: { id: string }) => row.id),
      );

      expect(ids).toHaveLength(3);
      expect(new Set(ids).size).toBe(3);
    });

    it('treats LIKE wildcards in q literally', async () => {
      await createOk({ name: 'Velvet cape', material: 'Other' });
      await createOk({ name: 'Denim coat', material: 'Other' });

      // Without escaping, '%' matches everything and '_' matches any character.
      await asOwner().get('/products?q=%25').expect(200).expect((response) => {
        expect(response.body.data).toHaveLength(0);
      });
      await asOwner().get('/products?q=Velvet_cape').expect(200).expect((response) => {
        expect(response.body.data).toHaveLength(0);
      });

      const literal = await asOwner().get('/products?q=Velvet%20cape').expect(200);
      expect(literal.body.data).toHaveLength(1);
      expect(literal.body.data[0].name).toBe('Velvet cape');
    });

    it('accepts the documented sort values', async () => {
      await createOk({ name: 'First item' });
      await createOk({ name: 'Second item' });

      const newest = await asOwner().get('/products?sort=newest').expect(200);
      const recommended = await asOwner().get('/products?sort=recommended').expect(200);

      // OQ-36 is open: both values deliberately resolve to the same order.
      expect(newest.body.data.map((row: { id: string }) => row.id)).toEqual(
        recommended.body.data.map((row: { id: string }) => row.id),
      );
      expect(recommended.body.meta.appliedFilters.sort).toBe('recommended');
    });
  });

  describe('GET /users/me/products', () => {
    it('returns only the caller\'s products', async () => {
      await createOk();

      const mine = await asOwner().get('/users/me/products').expect(200);
      const theirs = await request(server as never)
        .get(`${API}/users/me/products`)
        .set('Authorization', `Bearer ${other.token}`)
        .expect(200);

      expect(mine.body.data).toHaveLength(1);
      expect(theirs.body.data).toHaveLength(0);
      expect(theirs.body.meta.total).toBe(0);
    });

    /**
     * The distinction this feed exists for: the catalog is platform-wide, this
     * one is the caller's own shelf. Same data, same caller, different totals.
     */
    it('stays separate from the platform-wide catalog', async () => {
      await createOk();
      await createOk(
        { name: 'Wool coat', category: 'Men', type: 'Outerwear' },
        other.token,
      );

      const catalog = await asOwner().get('/products').expect(200);
      const mine = await asOwner().get('/users/me/products').expect(200);

      expect(catalog.body.meta.total).toBe(2);
      expect(mine.body.meta.total).toBe(1);
      expect(mine.body.data.every((card: { isOwner: boolean }) => card.isOwner)).toBe(true);
    });
  });

  describe('GET /products/:id', () => {
    it('returns attributes plus review labels', async () => {
      const created = await createOk({ styleHoles: true });

      const detail = await asOwner().get(`/products/${created.id as string}`).expect(200);

      expect(detail.body.data.attributeLabels).toMatchObject({
        styleHoles: 'Yes',
        condition: '4',
        colors: 'Black, White',
        cut: 'Regular, C-Collar',
      });
      expect(detail.body.data.images).toHaveLength(1);
    });

    it('answers 404 for an unknown product', async () => {
      const response = await asOwner()
        .get('/products/3f1b6c1e-6f2f-4a4e-9d0e-1f2a3b4c5d6e')
        .expect(404);

      expect(response.body.error.code).toBe('PRODUCT_NOT_FOUND');
    });

    it('answers 400 for a malformed id', async () => {
      await asOwner().get('/products/not-a-uuid').expect(400);
    });
  });

  describe('PATCH /products/:id', () => {
    it('updates attributes for the owner', async () => {
      const created = await createOk();

      const updated = await asOwner()
        .patch(`/products/${created.id as string}`)
        .send({ condition: 5, colors: ['Red'], material: '100% Wool' })
        .expect(200);

      expect(updated.body.data.attributes).toMatchObject({
        condition: 5,
        colors: ['Red'],
        material: '100% Wool',
      });

      const stored = await prisma.product.findUnique({ where: { id: created.id as string } });
      expect(stored?.condition).toBe(5);
      expect(stored?.colors).toEqual(['Red']);
    });

    it('refuses to edit somebody else\'s product', async () => {
      const created = await createOk();

      const response = await asOther()
        .patch(`/products/${created.id as string}`)
        .send({ condition: 1 })
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects an empty body', async () => {
      const created = await createOk();

      const response = await asOwner()
        .patch(`/products/${created.id as string}`)
        .send({})
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('rejects null for a required attribute', async () => {
      const created = await createOk();

      const response = await asOwner()
        .patch(`/products/${created.id as string}`)
        .send({ brand: null })
        .expect(400);

      expect(response.body.error.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'brand' })]),
      );
    });

    it('rejects an invalid replacement value', async () => {
      const created = await createOk();

      await asOwner()
        .patch(`/products/${created.id as string}`)
        .send({ size: 'M/L' })
        .expect(400);
    });

    it('rejects fields the client must not set', async () => {
      const created = await createOk();

      await asOwner()
        .patch(`/products/${created.id as string}`)
        .send({ ownerId: other.id })
        .expect(400);
    });
  });

  describe('DELETE /products/:id', () => {
    it('refuses to delete somebody else\'s product', async () => {
      const created = await createOk();

      await asOther().delete(`/products/${created.id as string}`).expect(403);
      await expect(prisma.product.count()).resolves.toBe(1);
    });

    it('deletes the product, its images and the stored assets', async () => {
      const created = await createOk();

      await asOwner().delete(`/products/${created.id as string}`).expect(204);

      await expect(prisma.product.count()).resolves.toBe(0);
      await expect(prisma.productImage.count()).resolves.toBe(0);
      expect(fakeStorage.deleteImage).toHaveBeenCalledWith(
        `smart-thrift-store/products/${owner.id}-0`,
      );
      await asOwner().get(`/products/${created.id as string}`).expect(404);
    });
  });
});
