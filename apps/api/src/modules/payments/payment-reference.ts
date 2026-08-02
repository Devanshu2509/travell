import { REFERENCE_SEQUENCES, formatReference } from '../../common/reference/reference';

/** Sequence backing the counter portion of a payment reference. */
export const PAYMENT_REFERENCE_SEQUENCE = REFERENCE_SEQUENCES.PAY;

/**
 * A human-quotable payment reference: `TRV-PAY-20260801-000001`.
 *
 * Readable over the phone to support — which is the whole point of never
 * showing a UUID to a person. Formatting is shared with every other reference
 * kind so they stay consistent.
 */
export function formatPaymentReference(sequenceValue: number, now: Date = new Date()): string {
  return formatReference('PAY', sequenceValue, now);
}
