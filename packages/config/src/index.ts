import { z } from 'zod';

/**
 * Validate and type an environment source against a Zod schema.
 *
 * This is deliberately generic: it does not know about any application-specific
 * variables. Each app defines its own schema and calls this to obtain a typed,
 * validated configuration object, failing fast on misconfiguration.
 *
 * @example
 * const env = parseEnv(z.object({ PORT: z.coerce.number().default(3000) }));
 */
export function parseEnv<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  source: Record<string, unknown> = process.env,
): z.infer<TSchema> {
  const result = schema.safeParse(source);

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  return result.data;
}

export { z };
