import { envSchema, type Env } from './env.schema';

/**
 * Validate a raw configuration source (typically `process.env`) against the
 * environment schema. Throws a descriptive error listing every invalid field
 * so misconfiguration fails fast at application startup.
 *
 * This mirrors the generic `parseEnv` helper in `@travell/config`, but is kept
 * local to the API: `@travell/config` is an ESM-only package and this Nest
 * application compiles to CommonJS, so importing it at runtime would introduce
 * ESM/CJS interop friction. See the milestone notes for the follow-up.
 */
export function validateEnv(source: Record<string, unknown>): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  return result.data;
}
