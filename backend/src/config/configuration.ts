import { envBool, envInt, envList, envString } from './env';

/**
 * Strongly typed view over the environment. Everything the application reads
 * from `process.env` is resolved here exactly once.
 */
export interface AppConfig {
  nodeEnv: string;
  isProduction: boolean;
  port: number;
  apiPrefix: string;
  corsOrigins: string[];
  swaggerEnabled: boolean;
  database: {
    url: string;
  };
  auth: {
    accessSecret: string;
    accessExpiresIn: string;
    refreshTtlDays: number;
    rememberMeTtlDays: number;
    bcryptRounds: number;
    passwordResetTtlMinutes: number;
    passwordResetUrl: string;
  };
  // throttle: {
  //   ttlMs: number;
  //   limit: number;
  //   loginLimit: number;
  //   loginTtlMs: number;
  //   registerLimit: number;
  //   registerTtlMs: number;
  //   forgotPasswordLimit: number;
  //   forgotPasswordTtlMs: number;
  // };
  cloudinary: {
    cloudName: string;
    apiKey: string;
    apiSecret: string;
    folder: string;
  };
  uploads: {
    avatarMaxBytes: number;
    productImageMaxBytes: number;
  };
  machineLearning: {
    baseUrl: string;
    timeoutMs: number;
  };
  mail: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    password: string;
    from: string;
  };
}

export default (): AppConfig => ({
  nodeEnv: envString('NODE_ENV', 'development'),
  isProduction: envString('NODE_ENV', 'development') === 'production',
  port: envInt('PORT', 3000),
  apiPrefix: envString('API_PREFIX', 'api/v1'),
  corsOrigins: envList('CORS_ORIGIN'),
  swaggerEnabled: envBool('SWAGGER_ENABLED', true),
  database: {
    url: envString('DATABASE_URL'),
  },
  auth: {
    accessSecret: envString('JWT_ACCESS_SECRET'),
    accessExpiresIn: envString('JWT_ACCESS_EXPIRES_IN', '15m'),
    refreshTtlDays: envInt('REFRESH_TOKEN_TTL_DAYS', 7),
    rememberMeTtlDays: envInt('REFRESH_REMEMBER_ME_TTL_DAYS', 30),
    bcryptRounds: envInt('BCRYPT_ROUNDS', 12),
    passwordResetTtlMinutes: envInt('PASSWORD_RESET_TOKEN_TTL_MINUTES', 60),
    passwordResetUrl: envString(
      'PASSWORD_RESET_URL',
      'http://localhost:5173/reset-password',
    ),
  },
  // throttle: {
  //   ttlMs: envInt('THROTTLE_TTL_MS', 60_000),
  //   limit: envInt('THROTTLE_LIMIT', 120),
  //   loginLimit: envInt('LOGIN_THROTTLE_LIMIT', 10),
  //   loginTtlMs: envInt('LOGIN_THROTTLE_TTL_MS', 900_000),
  //   registerLimit: envInt('REGISTER_THROTTLE_LIMIT', 5),
  //   registerTtlMs: envInt('REGISTER_THROTTLE_TTL_MS', 3_600_000),
  //   forgotPasswordLimit: envInt('FORGOT_PASSWORD_THROTTLE_LIMIT', 3),
  //   forgotPasswordTtlMs: envInt('FORGOT_PASSWORD_THROTTLE_TTL_MS', 3_600_000),
  // },
  cloudinary: {
    cloudName: envString('CLOUDINARY_CLOUD_NAME'),
    apiKey: envString('CLOUDINARY_API_KEY'),
    apiSecret: envString('CLOUDINARY_API_SECRET'),
    folder: envString('CLOUDINARY_FOLDER', 'smart-thrift-store'),
  },
  uploads: {
    avatarMaxBytes: envInt('UPLOAD_AVATAR_MAX_BYTES', 5 * 1024 * 1024),
    productImageMaxBytes: envInt('UPLOAD_PRODUCT_IMAGE_MAX_BYTES', 10 * 1024 * 1024),
  },
  machineLearning: {
    // Public inference service; the two concrete paths are fixed by the model
    // owner (`/predict/price`, `/predict/usage`).
    baseUrl: envString('ML_API_BASE_URL', 'https://rahma-hosam-revaluate-api.hf.space'),
    timeoutMs: envInt('ML_TIMEOUT_MS', 20_000),
  },
  mail: {
    host: envString('SMTP_HOST'),
    port: envInt('SMTP_PORT', 587),
    secure: envBool('SMTP_SECURE', false),
    user: envString('SMTP_USER'),
    password: envString('SMTP_PASSWORD'),
    from: envString('SMTP_FROM', 'ReValuate <no-reply@revaluate.local>'),
  },
});
