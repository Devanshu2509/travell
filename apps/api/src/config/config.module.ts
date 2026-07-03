import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AppConfigService } from './app-config.service';
import { validateEnv } from './env.validation';

/**
 * Centralized configuration module.
 *
 * Wraps Nest's ConfigModule with Zod-based validation (fail-fast at startup)
 * and exposes the typed {@link AppConfigService} globally. This is the single
 * entry point for configuration across the application.
 */
@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
  ],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class AppConfigModule {}
