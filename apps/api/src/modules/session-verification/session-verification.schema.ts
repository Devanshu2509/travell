import {
  bigint,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { v7 as uuidv7 } from 'uuid';

import { bookings } from '../bookings/booking.schema';
import { users } from '../users/users.schema';

/** Which end of the session is being verified. */
export const verificationPurposeEnum = pgEnum('session_verification_purpose', ['START', 'END']);

/**
 * How co-presence is proved.
 *
 * Every one of these is the same four-step ceremony — issue a short-lived
 * secret, present it, capture it, verify it — so a new method is a new enum
 * value plus a secret generator, never a schema or lifecycle change. `OTP` is
 * the only one implemented; the rest are declared so that stays true.
 */
export const verificationMethodEnum = pgEnum('session_verification_method', [
  'OTP',
  'QR',
  'NFC',
  'BLE',
]);

/**
 * `ISSUED` — live, awaiting the host to submit it.
 * `VERIFIED` — consumed successfully; single use.
 * `FAILED` — attempts exhausted.
 * `EXPIRED` — the window closed unused.
 */
export const verificationStatusEnum = pgEnum('session_verification_status', [
  'ISSUED',
  'VERIFIED',
  'EXPIRED',
  'FAILED',
]);

/**
 * A co-presence proof for one end of a booking's session.
 *
 * The secret is issued **to the traveller** and submitted **by the host**, so
 * completing the ceremony requires them to be together — that is what makes a
 * COMPLETED booking mean a real meeting happened, and therefore what makes
 * reviews and durations trustworthy.
 *
 * Only the HMAC hash is stored, exactly as `otp_codes` does: a database leak
 * cannot be replayed. `attempt_count` caps brute force over the small numeric
 * space, `consumed`/`VERIFIED` makes it single-use, and `expires_at` bounds the
 * window.
 */
export const sessionVerifications = pgTable(
  'session_verifications',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    /** Human-quotable code (TRV-SES-20260801-000001), used in support and the host UI. */
    reference: text('session_reference').notNull().unique(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id),

    purpose: verificationPurposeEnum('purpose').notNull(),
    method: verificationMethodEnum('method').notNull().default('OTP'),
    status: verificationStatusEnum('status').notNull().default('ISSUED'),

    /** HMAC-SHA256 of the code. Never the code itself. */
    secretHash: text('secret_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    verifiedAt: bigint('verified_at', { mode: 'number' }),

    /** The traveller who received it. */
    issuedToUserId: uuid('issued_to_user_id')
      .notNull()
      .references(() => users.id),
    /** The host who submitted it. */
    verifiedByUserId: uuid('verified_by_user_id').references(() => users.id),

    attemptCount: integer('attempt_count').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    /** Room for future proximity signals (geo, device, beacon strength). */
    verificationMetadata: jsonb('verification_metadata'),

    /** Optimistic-lock counter backing compare-and-set transitions. */
    version: integer('version').notNull().default(0),

    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now())
      .$onUpdateFn(() => Date.now()),
  },
  (table) => [
    index('session_verifications_booking_idx').on(table.bookingId, table.purpose, table.status),
  ],
);

export type SessionVerificationRow = typeof sessionVerifications.$inferSelect;
export type NewSessionVerificationRow = typeof sessionVerifications.$inferInsert;
export type VerificationPurpose = SessionVerificationRow['purpose'];
export type VerificationMethod = SessionVerificationRow['method'];
export type VerificationStatus = SessionVerificationRow['status'];
