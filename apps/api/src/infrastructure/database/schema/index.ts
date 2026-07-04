/**
 * Drizzle schema barrel.
 *
 * Aggregates the per-domain table definitions into a single typed `schema`
 * object handed to Drizzle, and is the entry point drizzle-kit reads to generate
 * migrations. Each domain owns its own table definitions; they are only composed
 * here.
 */
export * from '../../../modules/users/users.schema';
export * from '../../../modules/identity/identity.schema';
export * from '../../../modules/experiences/experiences.schema';

import { categories, experiences } from '../../../modules/experiences/experiences.schema';
import { otpCodes, refreshTokens } from '../../../modules/identity/identity.schema';
import { users } from '../../../modules/users/users.schema';

export const schema = { users, otpCodes, refreshTokens, categories, experiences };
