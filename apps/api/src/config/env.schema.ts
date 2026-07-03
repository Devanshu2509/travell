import { z } from 'zod';

/**
 * A boolean that may arrive as a real boolean or as the string "true"/"false"
 * (environment variables are always strings). Anything other than "true"/true
 * is treated as false.
 */
const booleanFromString = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((value) => value === true || value === 'true');

/**
 * The single source of truth for the application's environment configuration.
 *
 * Every value the application reads from the environment must be declared here.
 * Values are coerced and defaulted at the edge so the rest of the codebase can
 * rely on correctly typed configuration.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  // PostgreSQL (source of truth / transactional store)
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
  DATABASE_SSL: booleanFromString.default(false),

  // Redis (ephemeral state layer) — configuration only for now.
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),

  // JWT access tokens (stateless). Refresh tokens are opaque + DB-stored.
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
  JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),

  // Secret used to HMAC one-time passcodes before storage.
  OTP_HASH_SECRET: z.string().min(16, 'OTP_HASH_SECRET must be at least 16 characters'),
});

export type Env = z.infer<typeof envSchema>;
