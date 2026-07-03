import type { OtpChannel } from './otp/otp-sender';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// E.164: leading '+', first digit 1-9, total 7–15 digits.
const PHONE_RE = /^\+[1-9]\d{6,14}$/;

/** Normalize a contact for consistent storage/lookup (lowercase email, trim). */
export function normalizeContact(channel: OtpChannel, identifier: string): string {
  const trimmed = identifier.trim();
  return channel === 'EMAIL' ? trimmed.toLowerCase() : trimmed;
}

/** Whether a normalized contact is a plausible email / E.164 phone number. */
export function isValidContact(channel: OtpChannel, identifier: string): boolean {
  return channel === 'EMAIL' ? EMAIL_RE.test(identifier) : PHONE_RE.test(identifier);
}
