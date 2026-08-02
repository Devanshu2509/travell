import { generateOtpCode, hashOtpCode, verifyOtpCode } from './secret-code.util';

describe('secret-code.util', () => {
  const secret = 'unit-test-otp-secret';

  it('generates a numeric code of the requested length', () => {
    expect(generateOtpCode(6)).toMatch(/^\d{6}$/);
    expect(generateOtpCode(4)).toMatch(/^\d{4}$/);
  });

  it('does not always generate the same code', () => {
    const codes = new Set(Array.from({ length: 20 }, () => generateOtpCode(6)));
    expect(codes.size).toBeGreaterThan(1);
  });

  it('hashes deterministically and never contains the plaintext', () => {
    const hash = hashOtpCode('123456', secret);
    expect(hash).toBe(hashOtpCode('123456', secret));
    expect(hash).not.toContain('123456');
  });

  it('verifies the correct code and rejects an incorrect one', () => {
    const hash = hashOtpCode('123456', secret);
    expect(verifyOtpCode('123456', hash, secret)).toBe(true);
    expect(verifyOtpCode('654321', hash, secret)).toBe(false);
  });

  it('rejects verification when the secret differs', () => {
    const hash = hashOtpCode('123456', secret);
    expect(verifyOtpCode('123456', hash, 'different-secret')).toBe(false);
  });
});
