import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { v7 as uuidv7 } from 'uuid';

import { experiences } from '../experiences/experiences.schema';
import { hostProfiles } from '../hosts/host-profile.schema';
import { users } from '../users/users.schema';

/**
 * The complete booking lifecycle (design doc §4.1). The full set is declared up
 * front so later phases add transitions, not enum values — Postgres enum values
 * cannot be removed, so getting the vocabulary right once is cheaper than
 * migrating it repeatedly.
 *
 * Phase 1 implements only: PENDING → ACCEPTED | REJECTED.
 */
export const bookingStatusEnum = pgEnum('booking_status', [
  'PENDING',
  'ACCEPTED',
  'PAYMENT_PROCESSING',
  'CONFIRMED',
  'CHECK_IN_PENDING',
  'IN_PROGRESS',
  'CHECK_OUT_PENDING',
  'COMPLETED',
  'REJECTED',
  'EXPIRED',
  'WITHDRAWN',
  'PAYMENT_EXPIRED',
  'CANCELLED',
  'NO_SHOW',
  'DISPUTED',
]);

/**
 * How long the traveller wants. Every type is the same shape — a set of time
 * intervals — so adding a type never changes the schema (design doc §3.3).
 */
export const bookingDurationTypeEnum = pgEnum('booking_duration_type', [
  'HOURLY',
  'HALF_DAY',
  'FULL_DAY',
  'CUSTOM',
  'MULTI_DAY',
]);

/** Who proposes where to meet. */
export const meetingPreferenceEnum = pgEnum('booking_meeting_preference', [
  'HOST_SUGGESTS',
  'TRAVELLER_SUGGESTS',
  'SPECIFIC_PLACE',
]);

/**
 * Why a host declined. Structured so decline reasons are analysable (supply
 * gaps, service-area coverage) rather than trapped in free text; the optional
 * note carries the human detail the traveller reads.
 */
export const rejectReasonCodeEnum = pgEnum('booking_reject_reason_code', [
  'HOST_UNAVAILABLE',
  'OUTSIDE_SERVICE_AREA',
  'NOT_A_GOOD_MATCH',
  'PERSONAL_EMERGENCY',
  'OTHER',
]);

/**
 * A booking — the contract between a traveller and a host.
 *
 * Host-first by construction: `host_id` is NOT NULL while `experience_id` is
 * nullable, because "show me around" is the normal case and an example
 * experience is only optional context (design doc §1).
 *
 * Storage follows the hybrid model (design doc §3.2): everything the system must
 * query, validate or price on is a typed column; free-form traveller intent
 * lives in `request_details` jsonb with a `request_schema_version`, mirroring
 * `host_applications.form_data`. Scheduling instants are `timestamptz` (they
 * back range queries and the overlap constraint); audit timestamps stay
 * epoch-millisecond bigints per house convention.
 */
export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    /** Human-quotable code (TRV-XXXXXX) for support; the UUID is never shown. */
    reference: text('reference').notNull().unique(),

    travellerId: uuid('traveller_id')
      .notNull()
      .references(() => users.id),
    hostId: uuid('host_id')
      .notNull()
      .references(() => hostProfiles.id),
    experienceId: uuid('experience_id').references(() => experiences.id),

    status: bookingStatusEnum('status').notNull().default('PENDING'),
    durationType: bookingDurationTypeEnum('duration_type').notNull(),

    // Denormalised envelope over booking_slots (min start / max end).
    startsAt: timestamp('starts_at', { withTimezone: true, mode: 'date' }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true, mode: 'date' }).notNull(),
    /** IANA zone the booking was agreed in — never inferred later. */
    timezone: text('timezone').notNull(),

    groupSize: integer('group_size').notNull(),
    adults: integer('adults').notNull(),
    children: integer('children').notNull().default(0),
    infants: integer('infants').notNull().default(0),

    languages: text('languages').array(),
    /** Duty-of-care field — deliberately typed, never buried in jsonb. */
    accessibilityNeeds: text('accessibility_needs').array(),

    meetingPreference: meetingPreferenceEnum('meeting_preference').notNull(),
    meetingPointNote: text('meeting_point_note'),

    /** Evolving intent: purpose, interests, dislikes, special requests, dietary. */
    requestDetails: jsonb('request_details').notNull().default({}),
    requestSchemaVersion: integer('request_schema_version').notNull().default(1),

    /**
     * The price quoted to the traveller, snapshotted from the host's rate when
     * the request was made — so a later rate change never alters an existing
     * booking. Itemised pricing (line items, surcharges, discounts) is a later
     * phase; this is the single agreed amount the payment must match.
     */
    quotedAmount: integer('quoted_amount'),
    quotedCurrency: text('quoted_currency'),

    /** Host response deadline. Enforced lazily on accept/reject (design §15.5). */
    decisionDueAt: timestamp('decision_due_at', { withTimezone: true, mode: 'date' }).notNull(),
    acceptedAt: bigint('accepted_at', { mode: 'number' }),
    /** Optional note the host attaches when accepting ("Meet me at Gate 2."). */
    hostAcceptanceNote: text('host_acceptance_note'),
    /**
     * Payment deadline, set on acceptance. An acceptance holds the host's
     * calendar, so the hold is bounded: past this instant the booking is treated
     * as payment-expired (evaluated lazily; no scheduler yet).
     */
    paymentDueAt: timestamp('payment_due_at', { withTimezone: true, mode: 'date' }),
    confirmedAt: bigint('confirmed_at', { mode: 'number' }),

    /**
     * What actually happened, kept apart from the scheduled `starts_at`/`ends_at`.
     * Set only by verified check-in/check-out, and the duration is computed
     * server-side — a client's clock never decides how long a session ran.
     */
    actualStartedAt: bigint('actual_started_at', { mode: 'number' }),
    actualCompletedAt: bigint('actual_completed_at', { mode: 'number' }),
    actualDurationMinutes: integer('actual_duration_minutes'),

    rejectedAt: bigint('rejected_at', { mode: 'number' }),
    rejectReasonCode: rejectReasonCodeEnum('reject_reason_code'),
    rejectReasonNote: text('reject_reason_note'),

    /** Optimistic-lock counter backing compare-and-set transitions (design §15.2). */
    version: integer('version').notNull().default(0),

    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now())
      .$onUpdateFn(() => Date.now()),
    deletedAt: bigint('deleted_at', { mode: 'number' }),
  },
  (table) => [
    index('bookings_host_idx').on(table.hostId, table.status, table.startsAt),
    index('bookings_traveller_idx').on(table.travellerId, table.status, table.startsAt),
    index('bookings_decision_due_idx').on(table.status, table.decisionDueAt),
  ],
);

/**
 * The concrete time intervals a booking covers. Always one or more — a single
 * slot is not a special case — so hourly, full-day, multiple slots per day and
 * multi-day bookings are all the same shape (design doc §3.3).
 *
 * `host_id` is denormalised here solely so the overlap exclusion constraint can
 * live on this table (design doc §11.2 / §15.1); the constraint itself is added
 * in the migration because Drizzle cannot express EXCLUDE.
 */
export const bookingSlots = pgTable(
  'booking_slots',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id),
    hostId: uuid('host_id')
      .notNull()
      .references(() => hostProfiles.id),
    startsAt: timestamp('starts_at', { withTimezone: true, mode: 'date' }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true, mode: 'date' }).notNull(),
    sequence: integer('sequence').notNull(),
    /**
     * Whether this slot currently reserves the host's calendar. The design's
     * exclusion constraint predicates on the booking's status, but an EXCLUDE
     * predicate can only read columns of its own row — so the blocking decision
     * is projected here and flipped in the same transaction as the transition.
     * PENDING requests do not block (design §9.4): acceptance creates exclusivity.
     */
    blocking: boolean('blocking').notNull().default(false),
    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (table) => [
    index('booking_slots_host_idx').on(table.hostId, table.startsAt),
    index('booking_slots_booking_idx').on(table.bookingId),
    uniqueIndex('booking_slots_sequence_idx').on(table.bookingId, table.sequence),
  ],
);

/**
 * Append-only audit trail of every meaningful transition — the booking timeline,
 * the dispute evidence and the analytics source. Mirrors
 * `host_application_events`. Never mutated, never deleted.
 */
export const bookingEvents = pgTable(
  'booking_events',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id),
    type: text('type').notNull(), // REQUESTED | ACCEPTED | REJECTED
    actorType: text('actor_type').notNull(), // TRAVELLER | HOST | SYSTEM | ADMIN
    actorId: uuid('actor_id'),
    fromStatus: text('from_status'),
    toStatus: text('to_status'),
    message: text('message'),
    /** Structured detail for the timeline (amounts, reason codes, references). */
    metadata: jsonb('metadata'),
    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (table) => [index('booking_events_booking_idx').on(table.bookingId, table.createdAt)],
);

export type BookingRow = typeof bookings.$inferSelect;
export type NewBookingRow = typeof bookings.$inferInsert;
export type BookingSlotRow = typeof bookingSlots.$inferSelect;
export type NewBookingSlotRow = typeof bookingSlots.$inferInsert;
export type BookingEventRow = typeof bookingEvents.$inferSelect;
export type BookingStatus = BookingRow['status'];
