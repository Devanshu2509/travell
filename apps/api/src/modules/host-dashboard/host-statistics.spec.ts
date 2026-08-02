import type { BookingRow } from '../bookings/booking.schema';
import {
  computeBookingBreakdown,
  computeCompletionRate,
  computeGrossRevenue,
  computeResponsiveness,
} from './host-statistics';

/**
 * These four functions define what a host's performance *means*, and both the
 * host's own dashboard and the operator's console quote them. The cases that
 * matter are the ones where a plausible implementation would produce a number
 * that is subtly unfair to a real person.
 */

const HOUR = 60 * 60 * 1000;

function booking(overrides: Partial<BookingRow> = {}): BookingRow {
  return {
    status: 'PENDING',
    createdAt: 0,
    acceptedAt: null,
    rejectedAt: null,
    quotedAmount: null,
    quotedCurrency: null,
    startsAt: new Date(),
    endsAt: new Date(),
    ...overrides,
  } as BookingRow;
}

describe('computeResponsiveness', () => {
  it('has no opinion about a host who has never been asked', () => {
    // Not 0% — a host with no requests has done nothing wrong, and showing them
    // a zero would be a claim the data does not support.
    expect(computeResponsiveness([])).toEqual({
      responseRatePercentage: null,
      averageResponseMinutes: null,
    });
  });

  it('counts requests left to expire against the host', () => {
    // Ignoring a request is precisely what a response rate exists to capture,
    // so an expired request belongs in the denominator.
    const rows = [
      booking({ status: 'ACCEPTED', acceptedAt: HOUR }),
      booking({ status: 'EXPIRED' }),
    ];
    expect(computeResponsiveness(rows).responseRatePercentage).toBe(50);
  });

  it('counts a rejection as a response', () => {
    // Saying no promptly is responsive. Only silence is not.
    const rows = [booking({ status: 'REJECTED', rejectedAt: HOUR })];
    expect(computeResponsiveness(rows).responseRatePercentage).toBe(100);
  });

  it('averages decision time in minutes', () => {
    const rows = [
      booking({ status: 'ACCEPTED', createdAt: 0, acceptedAt: HOUR }),
      booking({ status: 'ACCEPTED', createdAt: 0, acceptedAt: 3 * HOUR }),
    ];
    expect(computeResponsiveness(rows).averageResponseMinutes).toBe(120);
  });

  it('never reports a negative response time from clock skew', () => {
    const rows = [booking({ status: 'ACCEPTED', createdAt: HOUR, acceptedAt: 0 })];
    expect(computeResponsiveness(rows).averageResponseMinutes).toBe(0);
  });
});

describe('computeCompletionRate', () => {
  it('is unknown until the host has committed to something', () => {
    expect(computeCompletionRate([booking({ status: 'PENDING' })])).toBeNull();
  });

  it('ignores bookings that died before the host accepted them', () => {
    // A traveller cancelling an un-accepted request says nothing about the host;
    // counting it would penalise popularity.
    const rows = [
      booking({ status: 'COMPLETED', acceptedAt: HOUR }),
      booking({ status: 'CANCELLED', acceptedAt: null }),
    ];
    expect(computeCompletionRate(rows)).toBe(100);
  });

  it('counts a cancellation after acceptance', () => {
    const rows = [
      booking({ status: 'COMPLETED', acceptedAt: HOUR }),
      booking({ status: 'CANCELLED', acceptedAt: HOUR }),
    ];
    expect(computeCompletionRate(rows)).toBe(50);
  });

  it('excludes trips that have not happened yet', () => {
    // An accepted booking in the future is neither a success nor a failure.
    const rows = [
      booking({ status: 'COMPLETED', acceptedAt: HOUR }),
      booking({ status: 'CONFIRMED', acceptedAt: HOUR }),
    ];
    expect(computeCompletionRate(rows)).toBe(100);
  });
});

describe('computeGrossRevenue', () => {
  it('counts only completed trips', () => {
    const rows = [
      booking({ status: 'COMPLETED', quotedAmount: 150_000, quotedCurrency: 'INR' }),
      booking({ status: 'CONFIRMED', quotedAmount: 999_999, quotedCurrency: 'INR' }),
    ];
    expect(computeGrossRevenue(rows)).toEqual({ amount: 150_000, currency: 'INR' });
  });

  it('is null when nothing has been earned', () => {
    expect(computeGrossRevenue([booking({ status: 'PENDING' })])).toBeNull();
  });

  it('skips completed trips that were never priced', () => {
    const rows = [
      booking({ status: 'COMPLETED', quotedAmount: null, quotedCurrency: null }),
      booking({ status: 'COMPLETED', quotedAmount: 50_000, quotedCurrency: 'INR' }),
    ];
    expect(computeGrossRevenue(rows)).toEqual({ amount: 50_000, currency: 'INR' });
  });
});

describe('computeBookingBreakdown', () => {
  it('sorts every status into exactly one bucket', () => {
    const rows = [
      booking({ status: 'PENDING' }),
      booking({ status: 'CONFIRMED' }),
      booking({ status: 'IN_PROGRESS' }),
      booking({ status: 'COMPLETED' }),
      booking({ status: 'CANCELLED' }),
      booking({ status: 'NO_SHOW' }),
    ];

    expect(computeBookingBreakdown(rows)).toEqual({
      total: 6,
      pendingRequests: 1,
      active: 2,
      completed: 1,
      cancelled: 2,
    });
  });
});
