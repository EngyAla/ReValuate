import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { hashToken } from '../src/common/utils/token.util';
import { PrismaService } from '../src/prisma/prisma.service';
import { createE2eApp, hasTestDatabase, resetDatabase } from './helpers/test-app';

const API = '/api/v1';
const PASSWORD = 'Thrift2026';

const describeWithDatabase = hasTestDatabase ? describe : describe.skip;

describeWithDatabase('Authentication (e2e)', () => {
  let app: INestApplication;
  let server: unknown;
  let prisma: PrismaService;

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
  });

  const registerUser = (overrides: Record<string, unknown> = {}) =>
    request(server as never)
      .post(`${API}/auth/register`)
      .send({
        fullName: 'Nour Ahmed',
        email: 'nour@example.com',
        password: PASSWORD,
        confirmPassword: PASSWORD,
        ...overrides,
      });

  const loginUser = (overrides: Record<string, unknown> = {}) =>
    request(server as never)
      .post(`${API}/auth/login`)
      .send({ email: 'nour@example.com', password: PASSWORD, ...overrides });

  /** Register returns no session, so tests sign in explicitly before using tokens. */
  const signIn = async (overrides: Record<string, unknown> = {}) => {
    const response = await loginUser(overrides).expect(200);
    return response.body.data as { accessToken: string; refreshToken: string };
  };

  describe('POST /auth/register', () => {
    it('creates the account and never leaks the hash', async () => {
      const response = await registerUser().expect(201);

      expect(response.body.data.user).toMatchObject({
        email: 'nour@example.com',
        fullName: 'Nour Ahmed',
        city: null,
        country: 'Egypt',
        profileImageUrl: null,
      });
      expect(response.body.data.user.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(response.body.data.user.passwordHash).toBeUndefined();

      // Register hands back the member only; the session is created by sign-in.
      expect(response.body.data.accessToken).toBeUndefined();
      expect(response.body.data.refreshToken).toBeUndefined();
      expect(response.body.data.expiresIn).toBeUndefined();

      const stored = await prisma.user.findUniqueOrThrow({
        where: { email: 'nour@example.com' },
      });
      expect(stored.passwordHash).not.toBe(PASSWORD);
      expect(stored.passwordHash.startsWith('$2')).toBe(true);

      // Whatever the service persists is a hash, never a usable raw token.
      const sessions = await prisma.refreshToken.findMany({ where: { userId: stored.id } });
      for (const session of sessions) {
        expect(session.tokenHash).toHaveLength(64);
      }
    });

    it('normalises the email to lower case', async () => {
      const response = await registerUser({ email: 'NoUr@Example.COM ' }).expect(201);

      expect(response.body.data.user.email).toBe('nour@example.com');
    });

    it('rejects a duplicate email with 409', async () => {
      await registerUser().expect(201);

      const response = await registerUser({ email: 'NOUR@example.com' }).expect(409);
      expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    });

    it('rejects a password/confirmation mismatch with 400 and a field detail', async () => {
      const response = await registerUser({ confirmPassword: 'SomethingElse1' }).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
      expect(response.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'confirmPassword' }),
        ]),
      );
    });

    it('rejects a weak password', async () => {
      const response = await registerUser({ password: 'password', confirmPassword: 'password' }).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
      expect(JSON.stringify(response.body)).not.toContain('passwordHash');
    });

    it('rejects unknown fields instead of mass-assigning them', async () => {
      const response = await registerUser({ passwordHash: 'injected', id: 'forced-id' }).expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
      // The account was never created, so nothing could be mass-assigned.
      const stored = await prisma.user.findUnique({ where: { email: 'nour@example.com' } });
      expect(stored).toBeNull();
    });

    it('always exposes a request id', async () => {
      const response = await registerUser({ email: 'not-an-email' }).expect(400);

      expect(response.headers['x-request-id']).toEqual(expect.any(String));
      expect(response.body.error.requestId).toBe(response.headers['x-request-id']);
    });
  });

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await registerUser().expect(201);
    });

    it('returns a fresh session for valid credentials', async () => {
      const response = await loginUser().expect(200);

      expect(response.body.data.user.email).toBe('nour@example.com');
      expect(response.body.data.accessToken).toEqual(expect.any(String));
      expect(response.body.data.rememberMe).toBeUndefined();
    });

    it('answers unknown email and wrong password identically', async () => {
      const unknown = await loginUser({ email: 'nobody@example.com' }).expect(401);
      const wrong = await loginUser({ password: 'WrongPass1' }).expect(401);

      expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(wrong.body.error.code).toBe(unknown.body.error.code);
      expect(wrong.body.error.message).toBe(unknown.body.error.message);
      expect(wrong.body.error.details).toBeUndefined();
    });

    it('applies the remember-me TTL to the refresh session', async () => {
      const response = await loginUser({ rememberMe: true }).expect(200);
      const session = await prisma.refreshToken.findUniqueOrThrow({
        where: { tokenHash: hashToken(response.body.data.refreshToken) },
      });

      expect(session.rememberMe).toBe(true);
      const days = (session.expiresAt.getTime() - Date.now()) / 86_400_000;
      expect(days).toBeGreaterThan(29.9);
      expect(days).toBeLessThan(30.1);
    });

    it('uses the short TTL when remember-me is absent', async () => {
      const response = await loginUser().expect(200);
      const session = await prisma.refreshToken.findUniqueOrThrow({
        where: { tokenHash: hashToken(response.body.data.refreshToken) },
      });

      expect(session.rememberMe).toBe(false);
      const days = (session.expiresAt.getTime() - Date.now()) / 86_400_000;
      expect(days).toBeGreaterThan(6.9);
      expect(days).toBeLessThan(7.1);
    });
  });

  describe('POST /auth/refresh', () => {
    it('rotates the refresh token', async () => {
      await registerUser().expect(201);
      const { refreshToken: original } = await signIn();

      const refreshed = await request(server as never)
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: original })
        .expect(200);

      expect(refreshed.body.data.refreshToken).not.toBe(original);
      expect(refreshed.body.data.accessToken).toEqual(expect.any(String));

      // The presented token is now revoked and unusable.
      await request(server as never)
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: original })
        .expect(401);
    });

    it('revokes the whole family when a rotated token is replayed', async () => {
      await registerUser().expect(201);
      const { refreshToken: original } = await signIn();

      const refreshed = await request(server as never)
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: original })
        .expect(200);
      const rotated = refreshed.body.data.refreshToken as string;

      const replay = await request(server as never)
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: original })
        .expect(401);
      expect(replay.body.error.code).toBe('INVALID_REFRESH_TOKEN');

      // The token that was still active is revoked as a precaution.
      await request(server as never)
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: rotated })
        .expect(401);
    });

    it('rejects an unknown token', async () => {
      const response = await request(server as never)
        .post(`${API}/auth/refresh`)
        .send({ refreshToken: 'a'.repeat(64) })
        .expect(401);

      expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
    });
  });

  describe('POST /auth/logout', () => {
    it('revokes the session, confirms it and is idempotent', async () => {
      await registerUser().expect(201);
      const { refreshToken } = await signIn();

      const first = await request(server as never)
        .post(`${API}/auth/logout`)
        .send({ refreshToken })
        .expect(200);
      expect(first.body.data.message).toBe('Logged out successfully.');

      const second = await request(server as never)
        .post(`${API}/auth/logout`)
        .send({ refreshToken })
        .expect(200);
      expect(second.body.data.message).toBe('Logged out successfully.');

      await request(server as never)
        .post(`${API}/auth/refresh`)
        .send({ refreshToken })
        .expect(401);
    });
  });

  describe('POST /auth/forgot-password', () => {
    it('answers identically for known and unknown emails', async () => {
      await registerUser().expect(201);

      const known = await request(server as never)
        .post(`${API}/auth/forgot-password`)
        .send({ email: 'nour@example.com' })
        .expect(202);
      const unknown = await request(server as never)
        .post(`${API}/auth/forgot-password`)
        .send({ email: 'nobody@example.com' })
        .expect(202);

      expect(known.body).toEqual(unknown.body);
      expect(known.body.data.message).toContain('If an account exists');
    });

    it('stores exactly one live token per account and invalidates the previous one', async () => {
      const registered = await registerUser().expect(201);
      const userId = registered.body.data.user.id as string;

      await request(server as never)
        .post(`${API}/auth/forgot-password`)
        .send({ email: 'nour@example.com' })
        .expect(202);

      const first = await prisma.passwordResetToken.findMany({
        where: { userId, usedAt: null },
      });
      expect(first).toHaveLength(1);

      await request(server as never)
        .post(`${API}/auth/forgot-password`)
        .send({ email: 'nour@example.com' })
        .expect(202);

      const live = await prisma.passwordResetToken.findMany({ where: { userId, usedAt: null } });
      expect(live).toHaveLength(1);
      expect(live[0].id).not.toBe(first[0].id);
    });
  });

  describe('POST /auth/reset-password', () => {
    const seedToken = async (
      userId: string,
      token: string,
      expiresAt = new Date(Date.now() + 3_600_000),
    ): Promise<void> => {
      await prisma.passwordResetToken.create({
        data: { userId, tokenHash: hashToken(token), expiresAt },
      });
    };

    it('consumes the token, changes the password and revokes sessions', async () => {
      const registered = await registerUser().expect(201);
      const userId = registered.body.data.user.id as string;
      const { refreshToken } = await signIn();
      const token = 'reset-token-abcdefghijklmnopqrstuvwxyz-0123456789';

      await seedToken(userId, token);

      await request(server as never)
        .post(`${API}/auth/reset-password`)
        .send({ token, newPassword: 'BrandNew123', confirmPassword: 'BrandNew123' })
        .expect(204);

      await loginUser({ password: 'BrandNew123' }).expect(200);
      await loginUser().expect(401);

      // Existing sessions are invalidated by the password change.
      await request(server as never)
        .post(`${API}/auth/refresh`)
        .send({ refreshToken })
        .expect(401);

      // The link cannot be used twice.
      const replay = await request(server as never)
        .post(`${API}/auth/reset-password`)
        .send({ token, newPassword: 'Another123', confirmPassword: 'Another123' })
        .expect(400);
      expect(replay.body.error.code).toBe('RESET_TOKEN_INVALID');
    });

    it('rejects an expired token', async () => {
      const registered = await registerUser().expect(201);
      const token = 'expired-token-abcdefghijklmnopqrstuvwxyz-0123456';

      await seedToken(registered.body.data.user.id as string, token, new Date(Date.now() - 1000));

      const response = await request(server as never)
        .post(`${API}/auth/reset-password`)
        .send({ token, newPassword: 'BrandNew123', confirmPassword: 'BrandNew123' })
        .expect(400);

      expect(response.body.error.code).toBe('RESET_TOKEN_INVALID');
    });

    it('rejects an unknown token', async () => {
      const response = await request(server as never)
        .post(`${API}/auth/reset-password`)
        .send({
          token: 'unknown-token-abcdefghijklmnopqrstuvwxyz-012345',
          newPassword: 'BrandNew123',
          confirmPassword: 'BrandNew123',
        })
        .expect(400);

      expect(response.body.error.code).toBe('RESET_TOKEN_INVALID');
    });

    it('rejects a weak new password before touching the token', async () => {
      const registered = await registerUser().expect(201);
      const token = 'weak-password-token-abcdefghijklmnopqrstuvwxyz-01';
      await seedToken(registered.body.data.user.id as string, token);

      const response = await request(server as never)
        .post(`${API}/auth/reset-password`)
        .send({ token, newPassword: 'weak', confirmPassword: 'weak' })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_FAILED');
      const record = await prisma.passwordResetToken.findUniqueOrThrow({
        where: { tokenHash: hashToken(token) },
      });
      expect(record.usedAt).toBeNull();
    });
  });
});
