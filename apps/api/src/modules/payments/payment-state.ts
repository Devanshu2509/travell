import type { PaymentStatus } from './payment.schema';

/** Payment event types written to the append-only audit trail. */
export type PaymentEventType =
  | 'PAYMENT_CREATED'
  | 'PAYMENT_STARTED'
  | 'PAYMENT_COMPLETED'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_EXPIRED';

/**
 * Legal payment transitions.
 *
 * A failed payment is terminal *for that attempt* — retrying creates a new
 * payment row rather than resurrecting the old one, so the history of what was
 * tried stays intact.
 */
const ALLOWED_TRANSITIONS: Partial<Record<PaymentStatus, PaymentStatus[]>> = {
  PENDING: ['PROCESSING', 'EXPIRED', 'FAILED'],
  PROCESSING: ['SUCCEEDED', 'FAILED', 'EXPIRED'],
};

export function canTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Terminal statuses — the attempt is finished, one way or another. */
const TERMINAL: PaymentStatus[] = ['SUCCEEDED', 'FAILED', 'EXPIRED'];

export function isTerminal(status: PaymentStatus): boolean {
  return TERMINAL.includes(status);
}

/** Statuses that still occupy the payment window and can therefore lapse. */
export function isOpen(status: PaymentStatus): boolean {
  return !isTerminal(status);
}
