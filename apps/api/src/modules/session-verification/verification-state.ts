import type { VerificationStatus } from './session-verification.schema';

/**
 * Legal verification transitions.
 *
 * Only a live (`ISSUED`) verification can move. Everything else is terminal —
 * a verified code can never be replayed, and a failed or expired one is
 * superseded by re-issuing, which creates a new row rather than reviving the
 * old one. That keeps the attempt history intact for fraud review.
 */
const ALLOWED: Partial<Record<VerificationStatus, VerificationStatus[]>> = {
  ISSUED: ['VERIFIED', 'FAILED', 'EXPIRED'],
};

export function canTransition(from: VerificationStatus, to: VerificationStatus): boolean {
  return ALLOWED[from]?.includes(to) ?? false;
}

/** A verification still awaiting the host's submission. */
export function isLive(status: VerificationStatus): boolean {
  return status === 'ISSUED';
}

export interface AttemptOutcome {
  /** Whether the submitted code matched. */
  matched: boolean;
  /** Attempts used after this one. */
  attemptCount: number;
  attemptsRemaining: number;
  /** True when this wrong attempt exhausted the allowance. */
  exhausted: boolean;
}

/**
 * Work out what a submission means, without touching the database.
 *
 * Kept pure so the brute-force policy is testable on its own: a wrong code
 * consumes an attempt, and exhausting the allowance burns the verification so
 * the host must re-issue (and the traveller gets a fresh code).
 */
export function evaluateAttempt(
  matched: boolean,
  currentAttempts: number,
  maxAttempts: number,
): AttemptOutcome {
  const attemptCount = matched ? currentAttempts : currentAttempts + 1;
  const attemptsRemaining = Math.max(0, maxAttempts - attemptCount);
  return {
    matched,
    attemptCount,
    attemptsRemaining,
    exhausted: !matched && attemptsRemaining === 0,
  };
}

/** Whole minutes between two instants, floored at zero. Backend-computed only. */
export function durationMinutes(startedAt: number, completedAt: number): number {
  return Math.max(0, Math.round((completedAt - startedAt) / 60_000));
}
