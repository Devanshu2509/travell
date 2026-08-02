import type { PaymentFailureReason, PaymentMethod } from '../payment.schema';

/** DI token for the active provider. Swap the binding, not the call sites. */
export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface AuthorizeInput {
  paymentId: string;
  reference: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
}

export interface AuthorizeSuccess {
  outcome: 'SUCCEEDED';
  /** The processor's own identifier for this charge. */
  providerReference: string;
  method: PaymentMethod;
  /** Populated once a gateway issues receipts; null until then. */
  receiptUrl: string | null;
}

export interface AuthorizeFailure {
  outcome: 'FAILED';
  reason: PaymentFailureReason;
  /** The provider's raw text. Diagnostics only — never branch on it. */
  providerMessage: string | null;
}

export type AuthorizeResult = AuthorizeSuccess | AuthorizeFailure;

/**
 * The boundary between this application and whoever actually moves money.
 *
 * Everything provider-specific lives behind this port — the same pattern the
 * Identity domain already uses for `OtpSender`. `PaymentsService` speaks only in
 * these types, so adding Stripe or Razorpay is a new adapter plus a new binding,
 * with no change to the payment lifecycle, the booking state machine, or the API.
 *
 * `capture`, `void` and `refund` are deliberately absent: this phase settles in
 * one step and has no refunds. They join the interface in the phase that needs
 * them, when their semantics can be tested rather than guessed.
 */
export interface PaymentProvider {
  /** Which provider this adapter represents (recorded on the payment row). */
  readonly name: 'SIMULATED' | 'STRIPE' | 'RAZORPAY';

  /** Attempt to take the money. Never throws for a declined payment — that is a FAILED result. */
  authorize(input: AuthorizeInput): Promise<AuthorizeResult>;
}
