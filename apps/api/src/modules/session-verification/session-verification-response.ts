import type { SessionVerificationRow } from './session-verification.schema';

/**
 * What the host's screen sees.
 *
 * Conspicuously absent: the code. It is delivered to the traveller and never
 * returned by any endpoint — a host who could read it could complete a session
 * alone, which would make every downstream guarantee worthless.
 */
export interface SessionVerificationResponse {
  id: string;
  /** Human-quotable code shown in the host UI and used for support. */
  reference: string;
  bookingId: string;
  purpose: SessionVerificationRow['purpose'];
  method: SessionVerificationRow['method'];
  status: SessionVerificationRow['status'];
  expiresAt: string;
  /** Server-computed so the host's clock never decides whether a code is live. */
  secondsRemaining: number;
  attemptCount: number;
  maxAttempts: number;
  attemptsRemaining: number;
  verifiedAt: number | null;
  createdAt: number;
}

export function toSessionVerificationResponse(
  row: SessionVerificationRow,
): SessionVerificationResponse {
  const remainingMs = row.expiresAt.getTime() - Date.now();
  return {
    id: row.id,
    reference: row.reference,
    bookingId: row.bookingId,
    purpose: row.purpose,
    method: row.method,
    status: row.status,
    expiresAt: row.expiresAt.toISOString(),
    secondsRemaining: Math.max(0, Math.floor(remainingMs / 1000)),
    attemptCount: row.attemptCount,
    maxAttempts: row.maxAttempts,
    attemptsRemaining: Math.max(0, row.maxAttempts - row.attemptCount),
    verifiedAt: row.verifiedAt,
    createdAt: row.createdAt,
  };
}
