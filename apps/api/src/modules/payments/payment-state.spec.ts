import { canTransition, isOpen, isTerminal } from './payment-state';
import type { PaymentStatus } from './payment.schema';

describe('payment state machine', () => {
  describe('canTransition', () => {
    it('allows a pending payment to start processing', () => {
      expect(canTransition('PENDING', 'PROCESSING')).toBe(true);
    });

    it('allows a processing payment to settle either way', () => {
      expect(canTransition('PROCESSING', 'SUCCEEDED')).toBe(true);
      expect(canTransition('PROCESSING', 'FAILED')).toBe(true);
    });

    it('allows an unsettled payment to lapse', () => {
      expect(canTransition('PENDING', 'EXPIRED')).toBe(true);
      expect(canTransition('PROCESSING', 'EXPIRED')).toBe(true);
    });

    it('never moves a settled payment', () => {
      const settled: PaymentStatus[] = ['SUCCEEDED', 'FAILED', 'EXPIRED'];
      const targets: PaymentStatus[] = ['PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'EXPIRED'];
      for (const from of settled) {
        for (const to of targets) {
          expect(canTransition(from, to)).toBe(false);
        }
      }
    });

    it('cannot succeed without processing first', () => {
      expect(canTransition('PENDING', 'SUCCEEDED')).toBe(false);
    });

    it('cannot reopen a payment', () => {
      expect(canTransition('SUCCEEDED', 'PENDING')).toBe(false);
      expect(canTransition('EXPIRED', 'PROCESSING')).toBe(false);
    });
  });

  describe('isTerminal / isOpen', () => {
    it('treats settled statuses as terminal', () => {
      for (const status of ['SUCCEEDED', 'FAILED', 'EXPIRED'] as PaymentStatus[]) {
        expect(isTerminal(status)).toBe(true);
        expect(isOpen(status)).toBe(false);
      }
    });

    it('treats unsettled statuses as open', () => {
      for (const status of ['PENDING', 'PROCESSING'] as PaymentStatus[]) {
        expect(isTerminal(status)).toBe(false);
        expect(isOpen(status)).toBe(true);
      }
    });
  });
});
