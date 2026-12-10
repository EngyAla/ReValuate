import 'dotenv/config';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { configureApplication } from './app.setup';
import type { AppConfig } from './config/configuration';
import { APP_CONFIG } from './config/config.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  configureApplication(app);

  const config = app.get<AppConfig>(APP_CONFIG);
  const port = config.port;
  const apiPrefix = config.apiPrefix;

  await app.listen(port, '0.0.0.0');

  const logger = new Logger('Bootstrap');
  logger.log(`ReValuate API listening on http://localhost:${port}/${apiPrefix}`);
  if (config.swaggerEnabled) {
    logger.log(`Swagger UI available at http://localhost:${port}/docs`);
  }
}

bootstrap().catch((error: unknown) => {
  const logger = new Logger('Bootstrap');
  logger.error(
    `Application failed to start: ${error instanceof Error ? error.message : String(error)}`,
    error instanceof Error ? error.stack : undefined,
  );
  process.exit(1);
});
