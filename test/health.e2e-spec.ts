import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createE2eApp, hasTestDatabase } from './helpers/test-app';

const describeWithDatabase = hasTestDatabase ? describe : describe.skip;

describeWithDatabase('Health (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createE2eApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports the database as reachable without authentication', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    expect(response.body.data).toMatchObject({ status: 'ok', database: 'up' });
    expect(response.headers['x-request-id']).toEqual(expect.any(String));
  });

  it('returns the error envelope for unknown routes', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/does-not-exist').expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.error.requestId).toEqual(expect.any(String));
  });

  it('rejects requests with unknown fields on a public endpoint', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'nour@example.com', password: 'Thrift2026', admin: true })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_FAILED');
    expect(response.body.error.details[0].field).toBe('admin');
  });
});
