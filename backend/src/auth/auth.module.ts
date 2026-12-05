import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import type { AppConfig } from '../config/configuration';
import { APP_CONFIG } from '../config/config.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [
    // Global so the application-wide JwtAuthGuard can resolve JwtService.
    JwtModule.registerAsync({
      global: true,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        secret: config.auth.accessSecret,
        signOptions: { issuer: 'revaluate-api' },
        verifyOptions: { issuer: 'revaluate-api' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
