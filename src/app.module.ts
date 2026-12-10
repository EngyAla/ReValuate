import { Module } from '@nestjs/common';
// import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
// import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { CloudinaryModule } from './cloudinary/cloudinary.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import type { AppConfig } from './config/configuration';
import { APP_CONFIG, AppConfigModule } from './config/config.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { HealthModule } from './health/health.module';
import { MachineLearningModule } from './machine-learning/machine-learning.module';
import { MailModule } from './mail/mail.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProductsModule } from './products/products.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    AppConfigModule,
    // ThrottlerModule.forRootAsync({
    //   inject: [APP_CONFIG],
    //   useFactory: (config: AppConfig) => [
    //     {
    //       name: 'default',
    //       ttl: config.throttle.ttlMs,
    //       limit: config.throttle.limit,
    //     },
    //   ],
    // }),
    PrismaModule,
    MailModule,
    CloudinaryModule,
    HealthModule,
    AuthModule,
    UsersModule,
    CatalogModule,
    ProductsModule,
    DashboardModule,
    MachineLearningModule,
  ],
  providers: [
    // Order matters: rate limiting runs before authentication so a flood of
    // invalid tokens is rejected cheaply.
    // { provide: APP_GUARD, useClass: ThrottlerGuard },
    // { provide: APP_GUARD, useClass: JwtAuthGuard },
    // { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    // { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
