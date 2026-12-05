import { Global, Module } from '@nestjs/common';

import { PrismaService } from './prisma.service';

/** Single shared Prisma connection pool for the whole application. */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
