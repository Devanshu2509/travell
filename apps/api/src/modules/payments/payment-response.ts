import type { PaymentEventRow, PaymentRow } from './payment.schema';

export interface PaymentTimelineEntry {
  type: string;
  fromStatus: string | null;
  toStatus: string | null;
  message: string | null;
  createdAt: number;
}

/** What the traveller's payment screen renders. */
export interface PaymentResponse {
  id: string;
  /** Human-quotable code shown to the traveller and to support. */
  reference: string;
  bookingId: string;
  status: PaymentRow['status'];
  provider: PaymentRow['provider'];
  method: PaymentRow['method'];
  amount: number;
  currency: string;
  /** Deadline for this attempt, ISO-8601. Drives the countdown. */
  expiresAt: string;
  /** Seconds remaining, computed server-side so clients never trust device time. */
  secondsRemaining: number;
  paidAt: number | null;
  /** Structured cause — safe for the client to branch on. */
  failureReason: PaymentRow['failureReason'];
  /** Gateway-issued receipt. Null until a real provider supplies one. */
  receiptUrl: string | null;
  createdAt: number;
  timeline: PaymentTimelineEntry[];
}

export function toPaymentResponse(row: PaymentRow, events: PaymentEventRow[]): PaymentResponse {
  const remainingMs = row.expiresAt.getTime() - Date.now();
  return {
    id: row.id,
    reference: row.reference,
    bookingId: row.bookingId,
    status: row.status,
    provider: row.provider,
    method: row.method,
    amount: row.amount,
    currency: row.currency,
    expiresAt: row.expiresAt.toISOString(),
    secondsRemaining: Math.max(0, Math.floor(remainingMs / 1000)),
    paidAt: row.paidAt,
    failureReason: row.failureReason,
    receiptUrl: row.receiptUrl,
    createdAt: row.createdAt,
    timeline: events.map((event) => ({
      type: event.type,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      message: event.message,
      createdAt: event.createdAt,
    })),
  };
}
