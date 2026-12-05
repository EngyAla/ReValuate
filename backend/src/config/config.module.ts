import { Global, Module } from '@nestjs/common';

import configuration, { AppConfig } from './configuration';
import { validateEnvironment } from './env.validation';

/**
 * Injection token for the resolved application configuration.
 *
 * A plain typed provider is used instead of `@nestjs/config` on purpose: the
 * only release of that package compatible with Nest 11 in this registry is
 * ESM-only, and a CommonJS build cannot `require()` it. This provider gives the
 * same shape - one immutable object - with full static typing and no runtime
 * dependency.
 */
export const APP_CONFIG = Symbol('APP_CONFIG');

@Global()
@Module({
  providers: [
    {
      provide: APP_CONFIG,
      useFactory: (): AppConfig => {
        validateEnvironment(process.env as Record<string, unknown>);
        return configuration();
      },
    },
  ],
  exports: [APP_CONFIG],
})
export class AppConfigModule {}
