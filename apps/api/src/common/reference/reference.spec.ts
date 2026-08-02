import { REFERENCE_SEQUENCES, formatReference } from './reference';

describe('formatReference', () => {
  const day = new Date('2026-08-01T12:00:00.000Z');

  it('formats each kind with its own prefix', () => {
    expect(formatReference('PAY', 1, day)).toBe('TRV-PAY-20260801-000001');
    expect(formatReference('CHAT', 1, day)).toBe('TRV-CHAT-20260801-000001');
  });

  it('pads the counter to six digits', () => {
    expect(formatReference('CHAT', 42, day)).toBe('TRV-CHAT-20260801-000042');
    expect(formatReference('CHAT', 999_999, day)).toBe('TRV-CHAT-20260801-999999');
  });

  it('does not truncate once the counter outgrows six digits', () => {
    expect(formatReference('PAY', 1_000_000, day)).toBe('TRV-PAY-20260801-1000000');
  });

  it('uses UTC so a reference means the same thing everywhere', () => {
    expect(formatReference('CHAT', 7, new Date('2026-08-01T23:59:59.000Z'))).toBe(
      'TRV-CHAT-20260801-000007',
    );
    expect(formatReference('CHAT', 8, new Date('2026-08-02T00:00:00.000Z'))).toBe(
      'TRV-CHAT-20260802-000008',
    );
  });

  it('every kind has a backing sequence', () => {
    expect(REFERENCE_SEQUENCES.PAY).toBe('payment_reference_seq');
    expect(REFERENCE_SEQUENCES.CHAT).toBe('conversation_reference_seq');
  });
});
