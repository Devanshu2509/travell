import { bigint, index, integer, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { v7 as uuidv7 } from 'uuid';

import { users } from '../users/users.schema';

export const otpChannelEnum = pgEnum('otp_channel', ['PHONE', 'EMAIL']);

/**
 * One-time passcodes. Codes are stored HMAC-hashed (never in plaintext).
 * A single active (unconsumed, unexpired) code exists per identifier at a time;
 * `attempts` caps verification tries. Timestamps are epoch-millisecond integers.
 */
export const otpCodes = pgTable(
  'otp_codes',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    channel: otpChannelEnum('channel').notNull(),
    identifier: text('identifier').notNull(),
    codeHash: text('code_hash').notNull(),
    expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
    attempts: integer('attempts').notNull().default(0),
    consumedAt: bigint('consumed_at', { mode: 'number' }),
    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (table) => [index('otp_codes_identifier_idx').on(table.identifier)],
);

/**
 * Refresh-token sessions. The token itself is opaque and random; only its
 * SHA-256 hash is stored, so a DB read cannot reconstruct a valid token.
 * Revocation (logout) sets `revoked_at`.
 */
export const refreshTokens = pgTable('refresh_tokens', {
  id: uuid('id')
    .primaryKey()
    .$defaultFn(() => uuidv7()),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: bigint('expires_at', { mode: 'number' }).notNull(),
  revokedAt: bigint('revoked_at', { mode: 'number' }),
  createdAt: bigint('created_at', { mode: 'number' })
    .notNull()
    .$defaultFn(() => Date.now()),
});

export type OtpCodeRow = typeof otpCodes.$inferSelect;
export type RefreshTokenRow = typeof refreshTokens.$inferSelect;
