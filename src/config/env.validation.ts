/**
 * Fail-fast validation of the environment, executed by `ConfigModule.forRoot`.
 *
 * A misconfigured process should never accept traffic: everything that would
 * silently weaken security (missing signing secret, unusable pool size, wrong
 * port) is rejected at boot with a message that lists every problem at once.
 */
const REQUIRED = ['DATABASE_URL', 'JWT_ACCESS_SECRET'] as const;

export const validateEnvironment = (
  config: Record<string, unknown>,
): Record<string, unknown> => {
  const errors: string[] = [];

  const read = (key: string): string => {
    const value = config[key];
    return typeof value === 'string' ? value.trim() : '';
  };

  for (const key of REQUIRED) {
    if (!read(key)) {
      errors.push(`${key} is required.`);
    }
  }

  const accessSecret = read('JWT_ACCESS_SECRET');
  if (accessSecret && accessSecret.length < 32) {
    errors.push(
      'JWT_ACCESS_SECRET must be at least 32 characters long (generate one with: openssl rand -hex 64).',
    );
  }

  const nodeEnv = read('NODE_ENV') || 'development';
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    errors.push('NODE_ENV must be one of: development, test, production.');
  }

  const integer = (key: string, min: number, max: number): void => {
    const raw = read(key);
    if (!raw) {
      return;
    }
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
      errors.push(`${key} must be an integer between ${min} and ${max}.`);
    }
  };

  integer('PORT', 1, 65_535);
  integer('BCRYPT_ROUNDS', 4, 15);
  integer('REFRESH_TOKEN_TTL_DAYS', 1, 365);
  integer('REFRESH_REMEMBER_ME_TTL_DAYS', 1, 365);
  integer('PASSWORD_RESET_TOKEN_TTL_MINUTES', 1, 1_440);
  integer('SMTP_PORT', 1, 65_535);
  integer('UPLOAD_AVATAR_MAX_BYTES', 1_024, 52_428_800);
  integer('UPLOAD_PRODUCT_IMAGE_MAX_BYTES', 1_024, 52_428_800);
  integer('ML_TIMEOUT_MS', 1_000, 120_000);

  const mlBaseUrl = read('ML_API_BASE_URL');
  if (mlBaseUrl && !/^https?:\/\/[^\s]+$/i.test(mlBaseUrl)) {
    errors.push('ML_API_BASE_URL must be an absolute http(s) URL.');
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n - ${errors.join('\n - ')}\nCopy .env.example to .env and fill in the missing values.`,
    );
  }

  return config;
};
