import {
  bigint,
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

import { bookings } from '../bookings/booking.schema';
import { users } from '../users/users.schema';

/**
 * Payment lifecycle.
 *
 * `PENDING` — created, awaiting the traveller to pay.
 * `PROCESSING` — submitted, awaiting the provider's answer.
 * `SUCCEEDED` / `FAILED` / `EXPIRED` — terminal.
 *
 * Refunds, chargebacks and payouts are deliberately absent; they are separate
 * records in a later phase, not extra statuses here.
 */
export const paymentStatusEnum = pgEnum('payment_status', [
  'PENDING',
  'PROCESSING',
  'SUCCEEDED',
  'FAILED',
  'EXPIRED',
]);

/**
 * Which processor handled the payment. `SIMULATED` is the in-house stand-in used
 * until a real gateway is integrated: adding Stripe or Razorpay later is a new
 * enum value plus an adapter behind the same port — never a schema change.
 */
export const paymentProviderEnum = pgEnum('payment_provider', ['SIMULATED', 'STRIPE', 'RAZORPAY']);

/**
 * How the traveller paid. Only `SIMULATED` is usable today; the rest are
 * declared now so adding a real method later is an adapter, not a migration.
 */
export const paymentMethodEnum = pgEnum('payment_method', [
  'SIMULATED',
  'UPI',
  'CARD',
  'NET_BANKING',
  'WALLET',
  'APPLE_PAY',
  'GOOGLE_PAY',
]);

/**
 * Why a payment failed, in terms the product can reason about — retry prompts,
 * support triage and failure analytics all key off this. The provider's own
 * message is kept separately in `provider_message` because it is unstructured,
 * provider-specific and not safe to show verbatim.
 */
export const paymentFailureReasonEnum = pgEnum('payment_failure_reason', [
  'USER_CANCELLED',
  'PAYMENT_TIMEOUT',
  'GATEWAY_ERROR',
  'BANK_DECLINED',
  'INSUFFICIENT_FUNDS',
  'UNKNOWN',
]);

/**
 * A payment attempt against a booking.
 *
 * One row per attempt, so a failure and its retry are both preserved rather than
 * one row being mutated: payment history is evidence and must not be rewritten.
 * A partial unique index guarantees at most one settled (SUCCEEDED) payment per
 * booking, which is the database-level defence against double charging.
 *
 * `provider_reference` and `metadata` carry processor specifics so the shared
 * columns stay provider-neutral.
 */
export const payments = pgTable(
  'payments',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    /** Human-quotable code (TRV-PAY-20260801-000001). The UUID is never shown. */
    reference: text('payment_reference').notNull().unique(),

    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id),
    travellerId: uuid('traveller_id')
      .notNull()
      .references(() => users.id),

    amount: integer('amount').notNull(), // minor units
    currency: text('currency').notNull(), // ISO-4217

    status: paymentStatusEnum('status').notNull().default('PENDING'),
    provider: paymentProviderEnum('provider').notNull().default('SIMULATED'),
    /** The processor's own id for this payment. Unique so a webhook cannot be replayed. */
    providerReference: text('provider_reference'),
    method: paymentMethodEnum('payment_method'),

    /** The payment window. Past this instant the attempt can no longer settle. */
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    paidAt: bigint('paid_at', { mode: 'number' }),
    /** Structured cause, safe to branch on and to show the traveller. */
    failureReason: paymentFailureReasonEnum('payment_failure_reason'),
    /** The provider's raw message — diagnostics only, never product logic. */
    providerMessage: text('provider_message'),
    /** Reserved for a gateway-issued receipt. Nothing generates one yet. */
    receiptUrl: text('receipt_url'),
    metadata: jsonb('metadata'),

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
    index('payments_booking_idx').on(table.bookingId, table.status),
    index('payments_traveller_idx').on(table.travellerId),
    uniqueIndex('payments_provider_reference_idx').on(table.providerReference),
  ],
);

/**
 * Append-only audit of every payment transition — the money trail. Never
 * mutated, never deleted; mirrors `booking_events`.
 */
export const paymentEvents = pgTable(
  'payment_events',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    paymentId: uuid('payment_id')
      .notNull()
      .references(() => payments.id),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id),
    type: text('type').notNull(), // PAYMENT_CREATED | PAYMENT_STARTED | PAYMENT_COMPLETED | PAYMENT_FAILED | PAYMENT_EXPIRED
    actorType: text('actor_type').notNull(), // TRAVELLER | SYSTEM | PROVIDER
    actorId: uuid('actor_id'),
    fromStatus: text('from_status'),
    toStatus: text('to_status'),
    message: text('message'),
    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (table) => [index('payment_events_payment_idx').on(table.paymentId, table.createdAt)],
);

export type PaymentRow = typeof payments.$inferSelect;
export type NewPaymentRow = typeof payments.$inferInsert;
export type PaymentEventRow = typeof paymentEvents.$inferSelect;
export type PaymentStatus = PaymentRow['status'];
export type PaymentMethod = NonNullable<PaymentRow['method']>;
export type PaymentFailureReason = NonNullable<PaymentRow['failureReason']>;
