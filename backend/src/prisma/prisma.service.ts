import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

import type { AppConfig } from '../config/configuration';
import { APP_CONFIG } from '../config/config.module';
import { PrismaClient } from '../generated/prisma/client';


@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    const adapter = new PrismaPg(config.database.url, {
      schema: 'public',
      onPoolError: (error: Error) => {
        // Never log the connection string: it contains the password.
        new Logger('PrismaPool').error(`Idle PostgreSQL client error: ${error.message}`);
      },
      onConnectionError: (error: Error) => {
        new Logger('PrismaPool').error(`PostgreSQL connection error: ${error.message}`);
      },
    });

    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      this.logger.log('Connected to PostgreSQL');
    } catch (error) {
      this.logger.error(
        `Unable to connect to PostgreSQL: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
