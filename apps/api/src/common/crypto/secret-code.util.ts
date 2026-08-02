import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

/**
 * Short numeric secret codes, stored only as HMAC hashes.
 *
 * Shared by every domain that issues a code a human reads aloud — auth OTPs and
 * booking session verification. One implementation means one place to audit and
 * one place to rotate, rather than security-critical crypto copied per module.
 */

/** Generate a cryptographically secure numeric OTP of the given length. */
export function generateOtpCode(length: number): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += randomInt(0, 10).toString();
  }
  return code;
}

/** HMAC-SHA256 hash of a code, keyed by a server secret (never store plaintext). */
export function hashOtpCode(code: string, secret: string): string {
  return createHmac('sha256', secret).update(code).digest('hex');
}

/** Constant-time comparison of a candidate code against a stored hash. */
export function verifyOtpCode(code: string, hash: string, secret: string): boolean {
  const expected = Buffer.from(hashOtpCode(code, secret), 'hex');
  const actual = Buffer.from(hash, 'hex');
  if (expected.length !== actual.length) {
    return false;
  }
  return timingSafeEqual(expected, actual);
}
