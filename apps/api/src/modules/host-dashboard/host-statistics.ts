import { sql } from 'drizzle-orm';

import type { BookingRow } from '../bookings/booking.schema';
import { hostProfiles } from '../hosts/host-profile.schema';

/**
 * How a host's performance is measured — in one place.
 *
 * These numbers appear in two very different products: the host's own dashboard
 * ("am I doing well?") and the operator's Hosts console ("is this host doing
 * well enough?"). They have to agree. A host told their response rate is 92%
 * and an operator seeing 87% for the same person is not a rounding
 * disagreement, it is a support ticket nobody can close.
 *
 * Everything here is pure and derived from rows — no stored counters — so a
 * statistic cannot drift from the records it describes.
 */

/** Booking states that mean "this trip is still going to happen". */
export const ACTIVE_BOOKING_STATUSES: BookingRow['status'][] = [
  'ACCEPTED',
  'PAYMENT_PROCESSING',
  'CONFIRMED',
  'CHECK_IN_PENDING',
  'IN_PROGRESS',
  'CHECK_OUT_PENDING',
];

/** Every way a booking ends without the trip happening. */
export const CANCELLED_BOOKING_STATUSES: BookingRow['status'][] = [
  'CANCELLED',
  'REJECTED',
  'EXPIRED',
  'WITHDRAWN',
  'PAYMENT_EXPIRED',
  'NO_SHOW',
];

export interface Responsiveness {
  /** Share of decided requests out of everything that reached a decision point. */
  responseRatePercentage: number | null;
  /** Mean time from request to decision, in minutes. */
  averageResponseMinutes: number | null;
}

/**
 * Responsiveness measured from real decisions rather than a stored counter.
 *
 * The denominator is every request that reached a decision point — answered or
 * left to expire — because ignoring a request is exactly what a response rate is
 * meant to capture. A host with no requests yet has no rate, not a zero: `null`
 * says "not enough evidence", and showing 0% to someone who has done nothing
 * wrong is a different, wrong claim.
 */
export function computeResponsiveness(rows: BookingRow[]): Responsiveness {
  const answered = rows.filter((row) => row.acceptedAt !== null || row.rejectedAt !== null);
  const expired = rows.filter((row) => row.status === 'EXPIRED');
  const decidable = answered.length + expired.length;

  if (decidable === 0) {
    return { responseRatePercentage: null, averageResponseMinutes: null };
  }

  const totalMinutes = answered.reduce((sum, row) => {
    const decidedAt = row.acceptedAt ?? row.rejectedAt!;
    return sum + Math.max(0, (decidedAt - row.createdAt) / 60_000);
  }, 0);

  return {
    responseRatePercentage: Math.round((answered.length / decidable) * 100),
    averageResponseMinutes:
      answered.length === 0 ? null : Math.round(totalMinutes / answered.length),
  };
}

/**
 * Share of committed bookings that actually completed, 0–100.
 *
 * The denominator is bookings the host had already accepted — a traveller
 * cancelling before acceptance says nothing about the host, so counting it
 * against them would punish popularity. `null` until there is anything to judge.
 */
export function computeCompletionRate(rows: BookingRow[]): number | null {
  const committed = rows.filter(
    (row) =>
      row.acceptedAt !== null &&
      (row.status === 'COMPLETED' || CANCELLED_BOOKING_STATUSES.includes(row.status)),
  );
  if (committed.length === 0) return null;

  const completed = committed.filter((row) => row.status === 'COMPLETED');
  return Math.round((completed.length / committed.length) * 100);
}

/**
 * Gross booking value of completed trips.
 *
 * Gross, deliberately: payouts, commission and fees are not modelled yet, and
 * labelling an un-netted figure "earnings" would be the kind of number somebody
 * later builds a payout on.
 */
export function computeGrossRevenue(
  rows: BookingRow[],
): { amount: number; currency: string } | null {
  const priced = rows.filter(
    (row) => row.status === 'COMPLETED' && row.quotedAmount !== null && row.quotedCurrency !== null,
  );
  if (priced.length === 0) return null;

  return {
    amount: priced.reduce((sum, row) => sum + (row.quotedAmount ?? 0), 0),
    currency: priced[0]!.quotedCurrency!,
  };
}

export interface BookingBreakdown {
  total: number;
  pendingRequests: number;
  active: number;
  completed: number;
  cancelled: number;
}

/** Booking counts by lifecycle bucket — the same buckets on both surfaces. */
export function computeBookingBreakdown(rows: BookingRow[]): BookingBreakdown {
  return {
    total: rows.length,
    pendingRequests: rows.filter((row) => row.status === 'PENDING').length,
    active: rows.filter((row) => ACTIVE_BOOKING_STATUSES.includes(row.status)).length,
    completed: rows.filter((row) => row.status === 'COMPLETED').length,
    cancelled: rows.filter((row) => CANCELLED_BOOKING_STATUSES.includes(row.status)).length,
  };
}

/* ------------------------- the same, expressed in SQL ---------------------- */

/**
 * The statistics above as correlated subqueries over `host_profiles`.
 *
 * They exist because an operator's Hosts list must *sort and filter* by rating,
 * revenue and response rate across thousands of hosts, and that has to happen in
 * the database — loading every host's bookings to sort a page of 50 is not a
 * trade-off, it is an outage waiting for enough hosts.
 *
 * They live in this file, immediately below the functions they mirror, because
 * the real risk is not that SQL is hard: it is that someone changes what
 * "response rate" means in one representation and never sees the other. Any edit
 * above must be made below, and vice versa. The functions remain the definition
 * — detail views and the host's own dashboard use them — and these are the
 * projection that makes the definition sortable.
 */
const statusList = (statuses: string[]) =>
  sql.join(
    statuses.map((status) => sql`${status}`),
    sql`, `,
  );

/** Bookings that count towards a host's record: theirs, and not soft-deleted. */
const ownBookings = sql`from bookings b where b.host_id = ${hostProfiles.id} and b.deleted_at is null`;

/** Matches {@link computeResponsiveness}: answered ÷ (answered + expired). */
const decidable = sql`(b.accepted_at is not null or b.rejected_at is not null or b.status::text = 'EXPIRED')`;
const answered = sql`(b.accepted_at is not null or b.rejected_at is not null)`;

/** Matches {@link computeCompletionRate}: committed bookings that completed. */
const committed = sql`(b.accepted_at is not null and b.status::text in ('COMPLETED', ${statusList(
  CANCELLED_BOOKING_STATUSES,
)}))`;

export const HOST_STAT_SQL = {
  /** Mirrors `computeReputation`: VISIBLE reviews only. */
  averageRating: sql<number | null>`(
    select round(avg(r.overall_rating)::numeric, 1)::float8
      from reviews r
     where r.host_id = ${hostProfiles.id} and r.status::text = 'VISIBLE'
  )`,

  totalReviews: sql<number>`(
    select count(*)::int
      from reviews r
     where r.host_id = ${hostProfiles.id} and r.status::text = 'VISIBLE'
  )`,

  completedBookings: sql<number>`(
    select count(*)::int ${ownBookings} and b.status::text = 'COMPLETED'
  )`,

  activeBookings: sql<number>`(
    select count(*)::int ${ownBookings} and b.status::text in (${statusList(
      ACTIVE_BOOKING_STATUSES,
    )})
  )`,

  /** Mirrors `computeGrossRevenue`: gross value of completed trips, minor units. */
  totalRevenue: sql<number>`(
    select coalesce(sum(b.quoted_amount), 0)::bigint ${ownBookings}
       and b.status::text = 'COMPLETED' and b.quoted_amount is not null
  )`,

  revenueCurrency: sql<string | null>`(
    select b.quoted_currency ${ownBookings}
       and b.status::text = 'COMPLETED' and b.quoted_currency is not null
     limit 1
  )`,

  responseRate: sql<number | null>`(
    select case when count(*) filter (where ${decidable}) = 0 then null
                else round(100.0 * count(*) filter (where ${answered})
                           / count(*) filter (where ${decidable}))::int end
    ${ownBookings}
  )`,

  completionRate: sql<number | null>`(
    select case when count(*) filter (where ${committed}) = 0 then null
                else round(100.0 * count(*) filter (where ${committed} and b.status::text = 'COMPLETED')
                           / count(*) filter (where ${committed}))::int end
    ${ownBookings}
  )`,
} as const;
