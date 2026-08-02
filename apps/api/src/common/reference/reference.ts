/**
 * Human-quotable reference codes: `TRV-<KIND>-<YYYYMMDD>-<NNNNNN>`.
 *
 * Every user-facing record gets one so a UUID never has to be read aloud to
 * support. The counter comes from a per-kind Postgres sequence, which is what
 * makes concurrent creation collision-free — formatting is pure so it can be
 * tested without a database.
 */

/** Sequences backing each reference kind. Created in migrations. */
export const REFERENCE_SEQUENCES = {
  BKG: 'booking_reference_seq',
  PAY: 'payment_reference_seq',
  CHAT: 'conversation_reference_seq',
  SES: 'session_reference_seq',
  REV: 'review_reference_seq',
} as const;

export type ReferenceKind = keyof typeof REFERENCE_SEQUENCES;

/** "20260801" in UTC, so a reference means the same thing in every timezone. */
function utcDatePart(now: Date): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

export function formatReference(
  kind: ReferenceKind,
  sequenceValue: number,
  now: Date = new Date(),
): string {
  return `TRV-${kind}-${utcDatePart(now)}-${String(sequenceValue).padStart(6, '0')}`;
}
