import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import type { PaymentFailureReason } from '../payment.schema';
import type { AuthorizeInput, AuthorizeResult, PaymentProvider } from './payment-provider';

/**
 * The in-house stand-in used until a real gateway is integrated.
 *
 * It does not decide the outcome — the caller does, via `forcedOutcome` — because
 * there is no payment UI to declare intent yet. What it *does* provide is the
 * real shape of a provider response: an opaque reference, a structured failure
 * reason, a receipt slot. Swapping in Stripe changes this file only.
 */
@Injectable()
export class SimulatedPaymentProvider implements PaymentProvider {
  readonly name = 'SIMULATED' as const;

  authorize(
    input: AuthorizeInput,
    forcedOutcome:
      { outcome: 'SUCCEEDED' } | { outcome: 'FAILED'; reason: PaymentFailureReason } = {
      outcome: 'SUCCEEDED',
    },
  ): Promise<AuthorizeResult> {
    if (forcedOutcome.outcome === 'FAILED') {
      return Promise.resolve({
        outcome: 'FAILED',
        reason: forcedOutcome.reason,
        providerMessage: `Simulated decline (${forcedOutcome.reason}) for ${input.reference}.`,
      });
    }

    return Promise.resolve({
      outcome: 'SUCCEEDED',
      providerReference: `sim_${randomUUID()}`,
      method: input.method,
      // A real gateway populates this; the simulator has nothing to link to.
      receiptUrl: null,
    });
  }
}
