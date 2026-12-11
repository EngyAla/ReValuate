import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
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
  let jwt: JwtService;

  beforeAll(async () => {
    app = await createE2eApp();
    server = app.getHttpServer();
    prisma = app.get(PrismaService);
    jwt = app.get(JwtService);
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

  const refreshWith = (refreshToken: string) =>
    request(server as never).post(`${API}/auth/refresh`).send({ refreshToken });

  const logoutWith = (refreshToken: string) =>
    request(server as never).post(`${API}/auth/logout`).send({ refreshToken });

  /** Days left on the stored session, used to assert the TTL that was applied. */
  const sessionTtlDays = async (refreshToken: string): Promise<number> => {
    const session = await prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: hashToken(refreshToken) },
    });
    return (session.expiresAt.getTime() - Date.now()) / 86_400_000;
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
      // Register opens no session at all: nothing unreachable is written.
      expect(sessions).toHaveLength(0);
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
      expect(response.body.data.refreshToken).toEqual(expect.any(String));
      // Access tokens live 15 minutes; 900 is the advertised lifetime.
      expect(response.body.data.expiresIn).toBe(900);
      const payload = jwt.decode(response.body.data.accessToken) as { exp: number; iat: number };
      expect(payload.exp - payload.iat).toBe(900);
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
      const days = await sessionTtlDays(response.body.data.refreshToken);
      expect(days).toBeGreaterThan(29.9);
      expect(days).toBeLessThan(30.1);
    });

    it('uses the short TTL when remember-me is absent', async () => {
      const response = await loginUser().expect(200);
      const session = await prisma.refreshToken.findUniqueOrThrow({
        where: { tokenHash: hashToken(response.body.data.refreshToken) },
      });

      expect(session.rememberMe).toBe(false);
      const days = await sessionTtlDays(response.body.data.refreshToken);
      expect(days).toBeGreaterThan(6.9);
      expect(days).toBeLessThan(7.1);
    });
  });

  describe('Access tokens', () => {
    it('is accepted on a protected route until it expires', async () => {
      await registerUser().expect(201);
      const { accessToken } = await signIn();

      await request(server as never)
        .get(`${API}/users/me`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
    });

    it('rejects an expired access token with 401', async () => {
      const registered = await registerUser().expect(201);
      const expired = await jwt.signAsync(
        { sub: registered.body.data.user.id as string, email: 'nour@example.com' },
        { expiresIn: -10 },
      );

      const response = await request(server as never)
        .get(`${API}/users/me`)
        .set('Authorization', `Bearer ${expired}`)
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHENTICATED');
    });
  });

  describe('POST /auth/refresh', () => {
    it('returns a fresh access token and keeps the session token', async () => {
      await registerUser().expect(201);
      const { refreshToken } = await signIn();

      const refreshed = await refreshWith(refreshToken).expect(200);

      // The refresh token identifies the session, so refreshing never replaces
      // it: every copy the client holds stays valid until logout or expiry.
      expect(refreshed.body.data.refreshToken).toBe(refreshToken);
      expect(refreshed.body.data.expiresIn).toBe(900);

      // The access token it hands back is usable straight away.
      await request(server as never)
        .get(`${API}/users/me`)
        .set('Authorization', `Bearer ${refreshed.body.data.accessToken}`)
        .expect(200);

      const sessions = await prisma.refreshToken.findMany({
        where: { tokenHash: hashToken(refreshToken) },
      });
      expect(sessions).toHaveLength(1);
      expect(sessions[0].tokenHash).toHaveLength(64);
      expect(sessions[0].revokedAt).toBeNull();
    });

    it('keeps the 7-day policy and never slides it', async () => {
      await registerUser().expect(201);
      const { refreshToken } = await signIn();

      for (let attempt = 0; attempt < 5; attempt += 1) {
        await refreshWith(refreshToken).expect(200);
      }

      const days = await sessionTtlDays(refreshToken);
      expect(days).toBeGreaterThan(6.9);
      expect(days).toBeLessThan(7.1);
    });

    it('keeps the remember-me policy (30 days) across refreshes', async () => {
      await registerUser().expect(201);
      const { refreshToken } = await signIn({ rememberMe: true });

      await refreshWith(refreshToken).expect(200);
      await refreshWith(refreshToken).expect(200);

      const stored = await prisma.refreshToken.findUniqueOrThrow({
        where: { tokenHash: hashToken(refreshToken) },
      });
      expect(stored.rememberMe).toBe(true);
      const days = await sessionTtlDays(refreshToken);
      expect(days).toBeGreaterThan(29.9);
      expect(days).toBeLessThan(30.1);
    });

    it('keeps working for a client that reuses the token it got at login', async () => {
      // Regression for INVALID_REFRESH_TOKEN on a fresh session: the token used to
      // be rotated on every refresh, so a client that kept the login token (lost
      // refresh response, second tab, retry) was rejected - and its sessions were
      // revoked - a minute after the first refresh.
      const registered = await registerUser().expect(201);
      const userId = registered.body.data.user.id as string;
      const { refreshToken } = await signIn();

      for (let attempt = 0; attempt < 10; attempt += 1) {
        const response = await refreshWith(refreshToken).expect(200);
        expect(response.body.data.refreshToken).toBe(refreshToken);
      }

      // One session, still live: refreshing never mints or revokes anything.
      const active = await prisma.refreshToken.count({ where: { userId, revokedAt: null } });
      expect(active).toBe(1);
    });

    it('survives concurrent refreshes without signing any device out', async () => {
      const registered = await registerUser().expect(201);
      const userId = registered.body.data.user.id as string;
      const deviceA = await signIn();
      const deviceB = await signIn();

      const responses = await Promise.all([
        refreshWith(deviceA.refreshToken),
        refreshWith(deviceA.refreshToken),
        refreshWith(deviceA.refreshToken),
      ]);

      for (const response of responses) {
        expect(response.status).toBe(200);
        expect(response.body.data.refreshToken).toBe(deviceA.refreshToken);
      }

      const active = await prisma.refreshToken.count({ where: { userId, revokedAt: null } });
      expect(active).toBe(2);

      // The other device was never part of the race and keeps working.
      await refreshWith(deviceB.refreshToken).expect(200);
    });

    it('rejects an expired token without touching the live sessions', async () => {
      const registered = await registerUser().expect(201);
      const userId = registered.body.data.user.id as string;
      const { refreshToken: live } = await signIn();

      const expired = 'expired-refresh-token-abcdefghijklmnopqrstuvwxyz';
      await prisma.refreshToken.create({
        data: { userId, tokenHash: hashToken(expired), expiresAt: new Date(Date.now() - 1000) },
      });

      const response = await refreshWith(expired).expect(401);
      expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');

      await refreshWith(live).expect(200);
    });

    it('rejects a token revoked by logout without touching other sessions', async () => {
      await registerUser().expect(201);
      const deviceA = await signIn();
      const deviceB = await signIn();

      await logoutWith(deviceA.refreshToken).expect(200);

      const response = await refreshWith(deviceA.refreshToken).expect(401);
      expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');

      // A logged-out token is not evidence of theft: the other device survives.
      await refreshWith(deviceB.refreshToken).expect(200);
    });

    it('rejects an unknown token', async () => {
      const response = await refreshWith('a'.repeat(64)).expect(401);

      expect(response.body.error.code).toBe('INVALID_REFRESH_TOKEN');
    });
  });

  describe('POST /auth/logout', () => {
    it('revokes the session, confirms it and is idempotent', async () => {
      await registerUser().expect(201);
      const { refreshToken } = await signIn();

      const first = await logoutWith(refreshToken).expect(200);
      expect(first.body.data.message).toBe('Logged out successfully.');

      const second = await logoutWith(refreshToken).expect(200);
      expect(second.body.data.message).toBe('Logged out successfully.');

      await refreshWith(refreshToken).expect(401);
    });

    it('leaves the other sessions signed in', async () => {
      const registered = await registerUser().expect(201);
      const userId = registered.body.data.user.id as string;
      const deviceA = await signIn();
      const deviceB = await signIn();

      await logoutWith(deviceA.refreshToken).expect(200);

      await refreshWith(deviceA.refreshToken).expect(401);
      await refreshWith(deviceB.refreshToken).expect(200);

      const active = await prisma.refreshToken.count({ where: { userId, revokedAt: null } });
      // Only deviceB is left; refreshing it never created a second row.
      expect(active).toBe(1);
    });

    it('ends a session the client refreshed several times', async () => {
      await registerUser().expect(201);
      const deviceA = await signIn();
      const deviceB = await signIn();

      await refreshWith(deviceA.refreshToken).expect(200);
      await refreshWith(deviceA.refreshToken).expect(200);

      await logoutWith(deviceA.refreshToken).expect(200);

      await refreshWith(deviceA.refreshToken).expect(401);
      // The sign-out stays scoped to deviceA.
      await refreshWith(deviceB.refreshToken).expect(200);
    });

    it('answers an unknown token without an error and without revoking anything', async () => {
      await registerUser().expect(201);
      const { refreshToken } = await signIn();

      await logoutWith('unknown-token-abcdefghijklmnopqrstuvwxyz-01').expect(200);

      await refreshWith(refreshToken).expect(200);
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
      const deviceA = await signIn();
      const deviceB = await signIn();
      const token = 'reset-token-abcdefghijklmnopqrstuvwxyz-0123456789';

      await seedToken(userId, token);

      await request(server as never)
        .post(`${API}/auth/reset-password`)
        .send({ token, newPassword: 'BrandNew123', confirmPassword: 'BrandNew123' })
        .expect(204);

      await loginUser({ password: 'BrandNew123' }).expect(200);
      await loginUser().expect(401);

      // Existing sessions are invalidated by the password change, on every device.
      await refreshWith(deviceA.refreshToken).expect(401);
      await refreshWith(deviceB.refreshToken).expect(401);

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
