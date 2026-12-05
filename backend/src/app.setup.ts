import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';

import { requestIdMiddleware } from './common/middleware/request-id.middleware';
import type { AppConfig } from './config/configuration';
import { APP_CONFIG } from './config/config.module';

/**
 * Every HTTP-level concern shared by `main.ts` and the e2e suite.
 *
 * Keeping it in one place guarantees tests exercise the same pipeline
 * (prefix, validation, CORS, Swagger, correlation ids) as production.
 */
export const configureApplication = (app: INestApplication): void => {
  const config = app.get<AppConfig>(APP_CONFIG);

  const apiPrefix = config.apiPrefix;
  const corsOrigins = config.corsOrigins;
  const swaggerEnabled = config.swaggerEnabled;

  app.setGlobalPrefix(apiPrefix);
  app.use(requestIdMiddleware);
  app.use(helmet());

  app.enableCors({
    // An empty allow-list means "same origin only" in production; locally the
    // Vite dev server sends an Origin header, so reflect it instead.
    origin: corsOrigins.length > 0 ? corsOrigins : true,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 86_400,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      validationError: { target: false, value: false },
    }),
  );

  if (swaggerEnabled) {
    const documentBuilder = new DocumentBuilder()
      .setTitle('ReValuate API')
      .setDescription(
        'Smart digital thrift store backend. Implemented so far: foundation, authentication (F-01..F-04) and profile (F-05..F-06).',
      )
      .setVersion('1.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'bearer',
      )
      .addServer(`/${apiPrefix}`)
      .build();

    const document = SwaggerModule.createDocument(app, documentBuilder);
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }
};
