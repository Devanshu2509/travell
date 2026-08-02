import { bigint, index, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { v7 as uuidv7 } from 'uuid';

/**
 * Platform administrators.
 *
 * Deliberately a separate table from `users`: a marketplace user and a platform
 * operator are different kinds of principal with different lifecycles, different
 * credentials and different blast radius. Sharing one table would mean a bug in
 * marketplace signup could mint an operator, and it would leave "is this row an
 * admin?" as a column that every user query has to remember to check.
 */
export const adminRoleEnum = pgEnum('admin_role', [
  'SUPER_ADMIN',
  'OPS',
  'HOST_REVIEWER',
  'SUPPORT',
  'FINANCE',
  'CONTENT_MODERATOR',
  'ANALYST',
]);

export const adminStatusEnum = pgEnum('admin_status', ['ACTIVE', 'DISABLED']);

export const admins = pgTable(
  'admins',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    /** Lower-cased at the service boundary; unique so login has one answer. */
    email: text('email').notNull().unique(),
    /** scrypt, via the same `hashPassword` used for marketplace passwords. */
    passwordHash: text('password_hash').notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull(),
    role: adminRoleEnum('role').notNull().default('SUPPORT'),
    status: adminStatusEnum('status').notNull().default('ACTIVE'),
    lastLoginAt: bigint('last_login_at', { mode: 'number' }),
    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now())
      .$onUpdateFn(() => Date.now()),
  },
  (table) => [index('admins_status_idx').on(table.status)],
);

/**
 * Admin refresh-token sessions.
 *
 * A parallel table to `refresh_tokens` rather than a nullable `admin_id` column
 * on it: the existing table's `user_id` is a NOT NULL foreign key into `users`,
 * and loosening that to accommodate admins would weaken a constraint that
 * protects marketplace sessions. Same rotation semantics, same storage rule —
 * only the SHA-256 hash is persisted.
 */
export const adminRefreshTokens = pgTable('admin_refresh_tokens', {
  id: uuid('id')
    .primaryKey()
    .$defaultFn(() => uuidv7()),
  adminId: uuid('admin_id')
    .notNull()
    .references(() => admins.id),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  revokedAt: bigint('revoked_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' })
    .notNull()
    .$defaultFn(() => Date.now()),
});

export type AdminRow = typeof admins.$inferSelect;
export type NewAdminRow = typeof admins.$inferInsert;
export type AdminRefreshTokenRow = typeof adminRefreshTokens.$inferSelect;
export type AdminRole = AdminRow['role'];
export type AdminStatus = AdminRow['status'];

export const ADMIN_ROLES: AdminRole[] = adminRoleEnum.enumValues;
