const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const E164_RE = /^\+[1-9]\d{6,14}$/;

/** Strip spaces and common phone punctuation before validating/sending. */
export function normalizePhone(input: string): string {
  return input.replace(/[\s()-]/g, '');
}

export function isValidPhone(input: string): boolean {
  return E164_RE.test(input);
}

export function isValidEmail(input: string): boolean {
  return EMAIL_RE.test(input.trim());
}
