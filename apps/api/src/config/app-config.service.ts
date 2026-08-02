import { Injectable } from '@nestjs/common';

import type { Env } from './env.schema';
import { validateEnv } from './env.validation';

/**
 * Typed, structured accessor for application configuration.
 *
 * `ConfigModule.forRoot` (see {@link AppConfigModule}) loads `.env` into
 * `process.env` and validates it via Zod for fail-fast startup. This service
 * re-derives a fully typed, coerced, and grouped view of that configuration so
 * the rest of the application never reads `process.env` directly and never has
 * to deal with string round-tripping of coerced values.
 */
@Injectable()
export class AppConfigService {
  private readonly env: Env;

  constructor() {
    this.env = validateEnv(process.env);
  }

  get nodeEnv(): Env['NODE_ENV'] {
    return this.env.NODE_ENV;
  }

  get isProduction(): boolean {
    return this.env.NODE_ENV === 'production';
  }

  get isTest(): boolean {
    return this.env.NODE_ENV === 'test';
  }

  get port(): number {
    return this.env.PORT;
  }

  get log(): { readonly level: Env['LOG_LEVEL']; readonly pretty: boolean } {
    return { level: this.env.LOG_LEVEL, pretty: !this.isProduction };
  }

  get database(): { readonly url: string; readonly poolMax: number; readonly ssl: boolean } {
    return {
      url: this.env.DATABASE_URL,
      poolMax: this.env.DATABASE_POOL_MAX,
      ssl: this.env.DATABASE_SSL,
    };
  }

  get redis(): { readonly url: string } {
    return { url: this.env.REDIS_URL };
  }

  get auth(): {
    readonly accessSecret: string;
    readonly accessTtlSeconds: number;
    readonly refreshTtlDays: number;
  } {
    return {
      accessSecret: this.env.JWT_ACCESS_SECRET,
      accessTtlSeconds: this.env.JWT_ACCESS_TTL_SECONDS,
      refreshTtlDays: this.env.JWT_REFRESH_TTL_DAYS,
    };
  }

  /** Admin sessions: separate secret, shorter refresh window than the app's. */
  get adminAuth(): {
    readonly accessSecret: string;
    readonly accessTtlSeconds: number;
    readonly refreshTtlDays: number;
  } {
    return {
      accessSecret: this.env.ADMIN_JWT_ACCESS_SECRET,
      accessTtlSeconds: this.env.ADMIN_JWT_ACCESS_TTL_SECONDS,
      refreshTtlDays: this.env.ADMIN_JWT_REFRESH_TTL_DAYS,
    };
  }

  /** Allowlisted browser origins. An allowlist, never `*`. */
  get corsOrigins(): string[] {
    return this.env.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
  }

  get otp(): { readonly hashSecret: string } {
    return { hashSecret: this.env.OTP_HASH_SECRET };
  }
}
