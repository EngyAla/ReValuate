import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { PrismaService } from '../src/prisma/prisma.service';
import { createE2eApp, hasTestDatabase, resetDatabase } from './helpers/test-app';

const API = '/api/v1';
const PASSWORD = 'Thrift2026';

/** Real PNG signature followed by filler bytes - enough for the magic-byte check. */
const pngBytes = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 0x00),
]);

const describeWithDatabase = hasTestDatabase ? describe : describe.skip;

describeWithDatabase('Profile (e2e)', () => {
  let app: INestApplication;
  let server: unknown;
  let prisma: PrismaService;
  let accessToken: string;
  let userId: string;

  beforeAll(async () => {
    app = await createE2eApp();
    server = app.getHttpServer();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);

    const registered = await request(server as never)
      .post(`${API}/auth/register`)
      .send({
        fullName: 'Nour Ahmed',
        email: 'nour@example.com',
        password: PASSWORD,
        confirmPassword: PASSWORD,
      })
      .expect(201);

    userId = registered.body.data.user.id;

    // Register does not start a session, so the access token comes from sign-in.
    const session = await request(server as never)
      .post(`${API}/auth/login`)
      .send({ email: 'nour@example.com', password: PASSWORD })
      .expect(200);

    accessToken = session.body.data.accessToken;
  });

  const authenticated = () => ({
    get: (path: string) =>
      request(server as never).get(`${API}${path}`).set('Authorization', `Bearer ${accessToken}`),
    patch: (path: string) =>
      request(server as never).patch(`${API}${path}`).set('Authorization', `Bearer ${accessToken}`),
    post: (path: string) =>
      request(server as never).post(`${API}${path}`).set('Authorization', `Bearer ${accessToken}`),
    delete: (path: string) =>
      request(server as never).delete(`${API}${path}`).set('Authorization', `Bearer ${accessToken}`),
  });

  describe('GET /users/me', () => {
    it('requires authentication', async () => {
      const response = await request(server as never).get(`${API}/users/me`).expect(401);

      expect(response.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('rejects an invalid token', async () => {
      await request(server as never)
        .get(`${API}/users/me`)
        .set('Authorization', 'Bearer not-a-jwt')
        .expect(401);
    });

    it('returns only the caller profile', async () => {
      const response = await authenticated().get('/users/me').expect(200);

      expect(response.body.data).toMatchObject({
        id: userId,
        fullName: 'Nour Ahmed',
        email: 'nour@example.com',
        city: null,
        country: 'Egypt',
        roleLabel: 'Buyer & seller',
      });
      expect(response.body.data.passwordHash).toBeUndefined();
      expect(response.body.data.profileImagePublicId).toBeUndefined();
    });
  });

  describe('PATCH /users/me', () => {
    it('updates the allowed fields', async () => {
      const response = await authenticated()
        .patch('/users/me')
        .send({ fullName: 'Nour A. Ahmed', city: 'Cairo' })
        .expect(200);

      expect(response.body.data.fullName).toBe('Nour A. Ahmed');
      expect(response.body.data.city).toBe('Cairo');

      const stored = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      expect(stored.fullName).toBe('Nour A. Ahmed');
      expect(stored.city).toBe('Cairo');
    });

    it('clears the city with null', async () => {
      await authenticated().patch('/users/me').send({ city: 'Alexandria' }).expect(200);

      const response = await authenticated().patch('/users/me').send({ city: null }).expect(200);
      expect(response.body.data.city).toBeNull();
    });

    it('rejects an empty payload', async () => {
      const response = await authenticated().patch('/users/me').send({}).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('rejects fields the member must not change', async () => {
      for (const body of [
        { country: 'France' },
        { passwordHash: '$2b$12$injected' },
        { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' },
        { role: 'admin' },
      ]) {
        const response = await authenticated().patch('/users/me').send(body).expect(400);
        expect(response.body.error.code).toBe('VALIDATION_FAILED');
      }

      const stored = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      expect(stored.country).toBe('Egypt');
    });

    it('rejects an email that belongs to another account', async () => {
      await request(server as never)
        .post(`${API}/auth/register`)
        .send({
          fullName: 'Second Member',
          email: 'second@example.com',
          password: PASSWORD,
          confirmPassword: PASSWORD,
        })
        .expect(201);

      const response = await authenticated()
        .patch('/users/me')
        .send({ email: 'second@example.com' })
        .expect(409);

      expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    });

    it('normalises a changed email', async () => {
      const response = await authenticated()
        .patch('/users/me')
        .send({ email: 'Nour.New@Example.COM' })
        .expect(200);

      expect(response.body.data.email).toBe('nour.new@example.com');
    });

    it('rejects invalid values', async () => {
      await authenticated().patch('/users/me').send({ fullName: 'N' }).expect(400);
      await authenticated().patch('/users/me').send({ email: 'nope' }).expect(400);
      await authenticated().patch('/users/me').send({ city: 'A' }).expect(400);
    });
  });

  describe('POST /users/me/avatar', () => {
    it('rejects a request without a file', async () => {
      const response = await authenticated().post('/users/me/avatar').expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
    });

    it('rejects a client-declared MIME type that is not an image', async () => {
      const response = await authenticated()
        .post('/users/me/avatar')
        .attach('file', Buffer.from('plain text'), { filename: 'notes.txt', contentType: 'text/plain' })
        .expect(415);

      expect(response.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    });

    it('rejects a file that lies about being a PNG', async () => {
      const response = await authenticated()
        .post('/users/me/avatar')
        .attach('file', Buffer.from('<svg>not really png</svg>'), {
          filename: 'avatar.png',
          contentType: 'image/png',
        })
        .expect(415);

      expect(response.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    });

    it('rejects a file that exceeds the configured size', async () => {
      const oversized = Buffer.concat([pngBytes, Buffer.alloc(5 * 1024 * 1024 + 1024, 0x00)]);

      const response = await authenticated()
        .post('/users/me/avatar')
        .attach('file', oversized, { filename: 'big.png', contentType: 'image/png' })
        .expect(413);

      expect(response.body.error.code).toBe('FILE_TOO_LARGE');
    });

    it('reports a clear configuration error when Cloudinary is not set up', async () => {
      const response = await authenticated()
        .post('/users/me/avatar')
        .attach('file', pngBytes, { filename: 'avatar.png', contentType: 'image/png' })
        .expect(503);

      expect(response.body.error.code).toBe('IMAGE_STORAGE_NOT_CONFIGURED');
      // Nothing was persisted for a failed upload.
      const stored = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      expect(stored.profileImageUrl).toBeNull();
    });

    it('requires authentication', async () => {
      await request(server as never)
        .post(`${API}/users/me/avatar`)
        .attach('file', pngBytes, { filename: 'avatar.png', contentType: 'image/png' })
        .expect(401);
    });
  });

  describe('DELETE /users/me/avatar', () => {
    it('is a no-op when no image is stored and confirms the removal', async () => {
      const response = await authenticated().delete('/users/me/avatar').expect(200);

      expect(response.body.data.message).toBe('Avatar deleted successfully.');
    });
  });
});
