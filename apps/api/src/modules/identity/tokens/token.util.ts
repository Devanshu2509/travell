import { createHash, randomBytes } from 'node:crypto';

/** Generate a high-entropy opaque refresh token (256 bits, URL-safe). */
export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

/** SHA-256 of a refresh token — only the hash is persisted. */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
