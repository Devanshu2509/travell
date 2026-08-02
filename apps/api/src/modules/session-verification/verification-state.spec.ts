import type { VerificationStatus } from './session-verification.schema';
import { canTransition, durationMinutes, evaluateAttempt, isLive } from './verification-state';

describe('verification state machine', () => {
  describe('canTransition', () => {
    it('lets a live verification settle any of the three ways', () => {
      expect(canTransition('ISSUED', 'VERIFIED')).toBe(true);
      expect(canTransition('ISSUED', 'FAILED')).toBe(true);
      expect(canTransition('ISSUED', 'EXPIRED')).toBe(true);
    });

    it('never moves a settled verification — a used code cannot be replayed', () => {
      const settled: VerificationStatus[] = ['VERIFIED', 'FAILED', 'EXPIRED'];
      const targets: VerificationStatus[] = ['ISSUED', 'VERIFIED', 'FAILED', 'EXPIRED'];
      for (const from of settled) {
        for (const to of targets) {
          expect(canTransition(from, to)).toBe(false);
        }
      }
    });
  });

  describe('isLive', () => {
    it('is true only while issued', () => {
      expect(isLive('ISSUED')).toBe(true);
      for (const status of ['VERIFIED', 'FAILED', 'EXPIRED'] as VerificationStatus[]) {
        expect(isLive(status)).toBe(false);
      }
    });
  });

  describe('evaluateAttempt', () => {
    it('does not consume an attempt on success', () => {
      expect(evaluateAttempt(true, 2, 5)).toEqual({
        matched: true,
        attemptCount: 2,
        attemptsRemaining: 3,
        exhausted: false,
      });
    });

    it('consumes an attempt on a wrong code', () => {
      expect(evaluateAttempt(false, 0, 5)).toEqual({
        matched: false,
        attemptCount: 1,
        attemptsRemaining: 4,
        exhausted: false,
      });
    });

    it('marks the allowance exhausted on the final wrong attempt', () => {
      const outcome = evaluateAttempt(false, 4, 5);
      expect(outcome.attemptCount).toBe(5);
      expect(outcome.attemptsRemaining).toBe(0);
      expect(outcome.exhausted).toBe(true);
    });

    it('never reports negative attempts remaining', () => {
      expect(evaluateAttempt(false, 9, 5).attemptsRemaining).toBe(0);
    });

    it('a correct code at the last attempt still succeeds', () => {
      const outcome = evaluateAttempt(true, 4, 5);
      expect(outcome.matched).toBe(true);
      expect(outcome.exhausted).toBe(false);
    });
  });

  describe('durationMinutes', () => {
    it('rounds to the nearest minute', () => {
      const start = 1_700_000_000_000;
      expect(durationMinutes(start, start + 90 * 60_000)).toBe(90);
      expect(durationMinutes(start, start + 89.6 * 60_000)).toBe(90);
    });

    it('floors at zero rather than reporting negative time', () => {
      const start = 1_700_000_000_000;
      expect(durationMinutes(start, start - 60_000)).toBe(0);
    });

    it('is zero for an instantaneous session', () => {
      expect(durationMinutes(1_700_000_000_000, 1_700_000_000_000)).toBe(0);
    });
  });
});
