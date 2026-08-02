import { formatPaymentReference } from './payment-reference';

describe('formatPaymentReference', () => {
  const day = new Date('2026-08-01T12:00:00.000Z');

  it('formats a human-quotable reference', () => {
    expect(formatPaymentReference(1, day)).toBe('TRV-PAY-20260801-000001');
  });

  it('pads the counter to six digits', () => {
    expect(formatPaymentReference(42, day)).toBe('TRV-PAY-20260801-000042');
    expect(formatPaymentReference(999_999, day)).toBe('TRV-PAY-20260801-999999');
  });

  it('does not truncate once the counter outgrows six digits', () => {
    expect(formatPaymentReference(1_000_000, day)).toBe('TRV-PAY-20260801-1000000');
  });

  it('uses UTC so a reference means the same thing everywhere', () => {
    // Late evening in UTC+X is still 1 Aug in UTC.
    expect(formatPaymentReference(7, new Date('2026-08-01T23:59:59.000Z'))).toBe(
      'TRV-PAY-20260801-000007',
    );
    expect(formatPaymentReference(8, new Date('2026-08-02T00:00:00.000Z'))).toBe(
      'TRV-PAY-20260802-000008',
    );
  });

  it('zero-pads single-digit months and days', () => {
    expect(formatPaymentReference(3, new Date('2026-01-09T10:00:00.000Z'))).toBe(
      'TRV-PAY-20260109-000003',
    );
  });
});
