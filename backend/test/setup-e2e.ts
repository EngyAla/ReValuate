/**
 * Environment defaults for the e2e suite.
 *
 * Runs before the spec files are loaded (jest `setupFiles`), because
 * `AppModule` validates the environment while the module is being defined.
 *
 * Point the suite at a disposable database with `TEST_DATABASE_URL`; when it is
 * absent every database-backed suite skips itself instead of failing.
 */
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  'postgresql://postgres:postgres@127.0.0.1:5432/revaluate_e2e_placeholder?schema=public';
process.env.JWT_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET ?? 'e2e-only-access-secret-0123456789abcdef0123456789abcdef';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.BCRYPT_ROUNDS = process.env.BCRYPT_ROUNDS ?? '4';

// Keep endpoint-level throttling out of the way for functional tests; the
// dedicated rate-limit spec sets its own low limit before booting the app.
process.env.LOGIN_THROTTLE_LIMIT = process.env.LOGIN_THROTTLE_LIMIT ?? '1000';
process.env.REGISTER_THROTTLE_LIMIT = process.env.REGISTER_THROTTLE_LIMIT ?? '1000';
process.env.FORGOT_PASSWORD_THROTTLE_LIMIT = process.env.FORGOT_PASSWORD_THROTTLE_LIMIT ?? '1000';
process.env.THROTTLE_LIMIT = process.env.THROTTLE_LIMIT ?? '10000';

// The avatar tests assert the "storage not configured" branch, so the suite
// must never pick up real Cloudinary credentials from a local `.env`.
process.env.CLOUDINARY_CLOUD_NAME = '';
process.env.CLOUDINARY_API_KEY = '';
process.env.CLOUDINARY_API_SECRET = '';

// No SMTP in tests: the mail service falls back to logging.
process.env.SMTP_HOST = '';
process.env.SWAGGER_ENABLED = 'false';
