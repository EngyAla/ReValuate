import { INestApplication } from '@nestjs/common';
import request from 'supertest';

/**
 * Brute-force protection.
 *
 * The per-route limit is read while the modules are being defined, so the
 * environment is tightened *before* the application module graph is loaded -
 * hence the `require` inside `beforeAll` instead of a top-level import. The
 * database flag is therefore computed inline rather than imported.
 */
const describeWithDatabase = process.env.TEST_DATABASE_URL ? describe : describe.skip;

describeWithDatabase('Rate limiting (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.LOGIN_THROTTLE_LIMIT = '2';
    process.env.LOGIN_THROTTLE_TTL_MS = '60000';

    const { createE2eApp } = require('./helpers/test-app') as typeof import('./helpers/test-app');
    app = await createE2eApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects the third login attempt within the window with 429', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@example.com', password: 'Thrift2026' });

    await attempt().expect(401);
    await attempt().expect(401);

    const limited = await attempt().expect(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
  });
});
