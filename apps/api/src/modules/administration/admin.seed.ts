import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

import { hashPassword } from '../identity/account/password.util';
import { admins, type AdminRole, type AdminStatus } from './admin.schema';

export interface AdminSeedSpec {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: AdminRole;
  status: AdminStatus;
}

/**
 * The one administrator the platform ships with.
 *
 * A well-known development credential, not a production one — `admin` is a
 * four-character password and would be rejected by any sensible policy. It
 * exists so a fresh checkout has a way in; the deployment checklist is to change
 * it (or seed a real operator) before the panel is reachable from anywhere but
 * localhost.
 */
export const SUPER_ADMIN_SEED: AdminSeedSpec = {
  email: 'admin@travell.com',
  password: 'admin',
  firstName: 'Platform',
  lastName: 'Administrator',
  role: 'SUPER_ADMIN',
  status: 'ACTIVE',
};

export interface AdminSeedResult {
  email: string;
  created: boolean;
}

/**
 * Insert an administrator if that email is not taken.
 *
 * Idempotent by design, and specifically *not* an upsert: re-running the seed
 * must never reset a password an operator has since changed, nor re-enable an
 * account somebody deliberately disabled. Existing row wins; the seed only ever
 * fills a gap.
 */
export async function seedAdmin<TSchema extends Record<string, unknown>>(
  db: PostgresJsDatabase<TSchema>,
  spec: AdminSeedSpec = SUPER_ADMIN_SEED,
): Promise<AdminSeedResult> {
  const email = spec.email.trim().toLowerCase();

  const existing = await db
    .select({ id: admins.id })
    .from(admins)
    .where(eq(admins.email, email))
    .limit(1);
  if (existing.length > 0) {
    return { email, created: false };
  }

  await db.insert(admins).values({
    email,
    // Never stored in plaintext: the same scrypt helper the marketplace uses.
    passwordHash: await hashPassword(spec.password),
    firstName: spec.firstName,
    lastName: spec.lastName,
    role: spec.role,
    status: spec.status,
  });

  return { email, created: true };
}
