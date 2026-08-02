import type { BookingStatus } from './booking.schema';

/** Who caused a transition. Recorded on every booking event. */
export type BookingActorType = 'TRAVELLER' | 'HOST' | 'SYSTEM' | 'ADMIN';

/** Booking event types emitted so far. */
export type BookingEventType =
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'PAYMENT_REQUIRED'
  | 'PAYMENT_STARTED'
  | 'PAYMENT_COMPLETED'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_EXPIRED'
  | 'CONFIRMED'
  | 'CHECK_IN_STARTED'
  | 'SESSION_STARTED'
  | 'CHECK_OUT_STARTED'
  | 'SESSION_COMPLETED';

/**
 * The legal transitions implemented so far (design doc §4.2).
 *
 * Phase 1 rows 2–3 (accept / reject) plus phase 2 rows 6–9 (the payment
 * window). Transitions belonging to later phases — session verification,
 * cancellation, disputes — are deliberately absent: an unlisted transition is
 * illegal and is rejected before it reaches the database, so a half-built
 * lifecycle can never move a booking into a state nothing can service. Later
 * phases extend this map, never rewrite it.
 */
const ALLOWED_TRANSITIONS: Partial<Record<BookingStatus, BookingStatus[]>> = {
  PENDING: ['ACCEPTED', 'REJECTED'],
  // The payment window: pay, retry after a failure, or let it lapse.
  ACCEPTED: ['PAYMENT_PROCESSING', 'PAYMENT_EXPIRED'],
  PAYMENT_PROCESSING: ['CONFIRMED', 'ACCEPTED', 'PAYMENT_EXPIRED'],
  // The session: the host opens check-in, both parties prove co-presence, the
  // host opens check-out, and the same proof completes the booking. Each
  // "pending" state can fall back if the host abandons the attempt.
  CONFIRMED: ['CHECK_IN_PENDING'],
  CHECK_IN_PENDING: ['IN_PROGRESS', 'CONFIRMED'],
  IN_PROGRESS: ['CHECK_OUT_PENDING'],
  CHECK_OUT_PENDING: ['COMPLETED', 'IN_PROGRESS'],
};

/** True when `from → to` is a transition the system implements. */
export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/** The states reachable from `from` (drives client affordances). */
export function nextStates(from: BookingStatus): BookingStatus[] {
  return ALLOWED_TRANSITIONS[from] ?? [];
}

/**
 * Terminal states — no further transition is possible from these.
 * Kept complete (not phase-scoped) because "is this booking over?" is asked by
 * read models that must stay correct as later phases add transitions.
 */
const TERMINAL: BookingStatus[] = [
  'COMPLETED',
  'REJECTED',
  'EXPIRED',
  'WITHDRAWN',
  'PAYMENT_EXPIRED',
  'CANCELLED',
  'NO_SHOW',
];

export function isTerminal(status: BookingStatus): boolean {
  return TERMINAL.includes(status);
}

/**
 * What the booking is waiting on next. Computed here and returned by the API so
 * clients render one server-owned answer instead of each re-deriving the
 * lifecycle from `status` — the moment two clients disagree about what a state
 * means, the product is broken.
 */
export type BookingNextAction =
  | 'WAITING_FOR_HOST'
  | 'PAYMENT_REQUIRED'
  | 'PAYMENT_PROCESSING'
  | 'CHAT_AVAILABLE'
  | 'WAITING_FOR_CHECKIN'
  | 'WAITING_FOR_COMPLETION'
  | 'LEAVE_REVIEW'
  | 'NONE';

const NEXT_ACTION: Record<BookingStatus, BookingNextAction> = {
  PENDING: 'WAITING_FOR_HOST',
  ACCEPTED: 'PAYMENT_REQUIRED',
  PAYMENT_PROCESSING: 'PAYMENT_PROCESSING',
  // Payment is done and the conversation is open; check-in belongs to the day
  // itself, which is CHECK_IN_PENDING below.
  CONFIRMED: 'CHAT_AVAILABLE',
  CHECK_IN_PENDING: 'WAITING_FOR_CHECKIN',
  IN_PROGRESS: 'WAITING_FOR_COMPLETION',
  CHECK_OUT_PENDING: 'WAITING_FOR_COMPLETION',
  COMPLETED: 'LEAVE_REVIEW',
  REJECTED: 'NONE',
  EXPIRED: 'NONE',
  WITHDRAWN: 'NONE',
  PAYMENT_EXPIRED: 'NONE',
  CANCELLED: 'NONE',
  NO_SHOW: 'NONE',
  DISPUTED: 'NONE',
};

export function nextActionFor(status: BookingStatus): BookingNextAction {
  return NEXT_ACTION[status];
}

/** Statuses in which a payment may be created or retried. */
export function isPayable(status: BookingStatus): boolean {
  return status === 'ACCEPTED';
}
