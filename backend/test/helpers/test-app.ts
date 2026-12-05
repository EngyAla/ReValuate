import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { AppModule } from '../../src/app.module';
import { configureApplication } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';

/** True when a disposable database has been provided for the run. */
export const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);

/**
 * Boots the real application (same module graph, guards, pipes, filters and
 * interceptors as production) without listening on a port.
 */
export const createE2eApp = async (): Promise<INestApplication> => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.enableShutdownHooks();
  configureApplication(app);
  await app.init();
  return app;
};

/**
 * Empties the identity tables. `CASCADE` also clears refresh/reset tokens
 * through their foreign keys.
 */
export const resetDatabase = async (prisma: PrismaService): Promise<void> => {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users" CASCADE');
};
