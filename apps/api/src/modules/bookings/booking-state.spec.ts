import type { BookingStatus } from './booking.schema';
import { canTransition, isPayable, isTerminal, nextActionFor, nextStates } from './booking-state';

describe('booking state machine', () => {
  describe('canTransition', () => {
    it('allows the two decisions a host can make on a pending request', () => {
      expect(canTransition('PENDING', 'ACCEPTED')).toBe(true);
      expect(canTransition('PENDING', 'REJECTED')).toBe(true);
    });

    it('rejects transitions out of a decided booking', () => {
      expect(canTransition('ACCEPTED', 'REJECTED')).toBe(false);
      expect(canTransition('REJECTED', 'ACCEPTED')).toBe(false);
      expect(canTransition('ACCEPTED', 'ACCEPTED')).toBe(false);
    });

    it('allows the payment window transitions', () => {
      expect(canTransition('ACCEPTED', 'PAYMENT_PROCESSING')).toBe(true);
      expect(canTransition('PAYMENT_PROCESSING', 'CONFIRMED')).toBe(true);
      // A failed payment returns to ACCEPTED so the traveller can retry.
      expect(canTransition('PAYMENT_PROCESSING', 'ACCEPTED')).toBe(true);
      expect(canTransition('ACCEPTED', 'PAYMENT_EXPIRED')).toBe(true);
      expect(canTransition('PAYMENT_PROCESSING', 'PAYMENT_EXPIRED')).toBe(true);
    });

    it('rejects transitions belonging to later phases', () => {
      expect(canTransition('CONFIRMED', 'IN_PROGRESS')).toBe(false);
      expect(canTransition('CONFIRMED', 'COMPLETED')).toBe(false);
      expect(canTransition('PENDING', 'CONFIRMED')).toBe(false);
      // Payment cannot be skipped.
      expect(canTransition('ACCEPTED', 'CONFIRMED')).toBe(false);
    });

    it('never allows a transition out of a terminal state', () => {
      const terminals: BookingStatus[] = ['COMPLETED', 'REJECTED', 'EXPIRED', 'CANCELLED'];
      for (const from of terminals) {
        expect(nextStates(from)).toEqual([]);
      }
    });
  });

  describe('nextStates', () => {
    it('drives client affordances for a pending booking', () => {
      expect(nextStates('PENDING')).toEqual(['ACCEPTED', 'REJECTED']);
    });

    it('offers the payment window once accepted', () => {
      expect(nextStates('ACCEPTED')).toEqual(['PAYMENT_PROCESSING', 'PAYMENT_EXPIRED']);
    });

    it('offers nothing from a terminal state', () => {
      expect(nextStates('REJECTED')).toEqual([]);
    });
  });

  describe('nextActionFor', () => {
    it('tells each side what the booking is waiting on', () => {
      expect(nextActionFor('PENDING')).toBe('WAITING_FOR_HOST');
      expect(nextActionFor('ACCEPTED')).toBe('PAYMENT_REQUIRED');
      expect(nextActionFor('PAYMENT_PROCESSING')).toBe('PAYMENT_PROCESSING');
      // Payment is done and the thread is open; check-in belongs to the day itself.
      expect(nextActionFor('CONFIRMED')).toBe('CHAT_AVAILABLE');
      expect(nextActionFor('CHECK_IN_PENDING')).toBe('WAITING_FOR_CHECKIN');
      expect(nextActionFor('IN_PROGRESS')).toBe('WAITING_FOR_COMPLETION');
      expect(nextActionFor('COMPLETED')).toBe('LEAVE_REVIEW');
    });

    it('has nothing to ask for once a booking is over', () => {
      for (const status of [
        'REJECTED',
        'EXPIRED',
        'WITHDRAWN',
        'PAYMENT_EXPIRED',
        'CANCELLED',
        'NO_SHOW',
      ] as BookingStatus[]) {
        expect(nextActionFor(status)).toBe('NONE');
      }
    });

    it('covers every status (no undefined leaks to clients)', () => {
      const all: BookingStatus[] = [
        'PENDING',
        'ACCEPTED',
        'PAYMENT_PROCESSING',
        'CONFIRMED',
        'CHECK_IN_PENDING',
        'IN_PROGRESS',
        'CHECK_OUT_PENDING',
        'COMPLETED',
        'REJECTED',
        'EXPIRED',
        'WITHDRAWN',
        'PAYMENT_EXPIRED',
        'CANCELLED',
        'NO_SHOW',
        'DISPUTED',
      ];
      for (const status of all) {
        expect(nextActionFor(status)).toBeDefined();
      }
    });
  });

  describe('isPayable', () => {
    it('is payable only once the host has accepted', () => {
      expect(isPayable('ACCEPTED')).toBe(true);
      expect(isPayable('PENDING')).toBe(false);
      expect(isPayable('CONFIRMED')).toBe(false);
      expect(isPayable('REJECTED')).toBe(false);
      expect(isPayable('PAYMENT_EXPIRED')).toBe(false);
    });
  });

  describe('isTerminal', () => {
    it('recognises every terminal state', () => {
      for (const status of [
        'COMPLETED',
        'REJECTED',
        'EXPIRED',
        'WITHDRAWN',
        'PAYMENT_EXPIRED',
        'CANCELLED',
        'NO_SHOW',
      ] as BookingStatus[]) {
        expect(isTerminal(status)).toBe(true);
      }
    });

    it('does not treat open states as terminal', () => {
      for (const status of ['PENDING', 'ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'] as BookingStatus[]) {
        expect(isTerminal(status)).toBe(false);
      }
    });
  });
});
