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
const baseEnvSchema = z.object({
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

  // Admin JWTs are signed with their own secret. A shared secret would mean a
  // marketplace token and an operator token are cryptographically the same
  // object, and isolation would rest entirely on remembering to check a claim.
  ADMIN_JWT_ACCESS_SECRET: z
    .string()
    .min(16, 'ADMIN_JWT_ACCESS_SECRET must be at least 16 characters'),
  ADMIN_JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  ADMIN_JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(7),

  /**
   * Browser origins allowed to call this API, comma-separated. The admin panel
   * is a separate deployment on its own origin, so it cannot reach the API at
   * all without being listed here. Empty means "no browser origin" — the mobile
   * app is not a browser and is unaffected.
   */
  CORS_ORIGINS: z.string().default(''),

  // Secret used to HMAC one-time passcodes before storage.
  OTP_HASH_SECRET: z.string().min(16, 'OTP_HASH_SECRET must be at least 16 characters'),
});

/**
 * The two token families must not share a secret. If they did, a marketplace
 * access token would verify against the admin signer and isolation would rest
 * entirely on the `typ` claim check — one forgotten guard away from an operator
 * session. Failing at startup is the cheapest place to catch it.
 */
export const envSchema = baseEnvSchema.superRefine((env, ctx) => {
  if (env.ADMIN_JWT_ACCESS_SECRET === env.JWT_ACCESS_SECRET) {
    ctx.addIssue({
      code: 'custom',
      path: ['ADMIN_JWT_ACCESS_SECRET'],
      message: 'ADMIN_JWT_ACCESS_SECRET must differ from JWT_ACCESS_SECRET',
    });
  }
});

export type Env = z.infer<typeof envSchema>;
