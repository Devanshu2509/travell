import type { AuthTokens } from './types';

type Tokens = Pick<AuthTokens, 'accessToken' | 'refreshToken'>;

/**
 * Holds the in-memory tokens used by the API client for the Authorization
 * header and refresh flow, and mediates persistence + "auth expired" signalling
 * so the client stays decoupled from storage and React state.
 */
let current: Tokens | null = null;
let persistHandler: ((tokens: Tokens | null) => Promise<void>) | null = null;
let authExpiredHandler: (() => void) | null = null;

export const session = {
  getAccessToken: (): string | null => current?.accessToken ?? null,
  getRefreshToken: (): string | null => current?.refreshToken ?? null,
  hasSession: (): boolean => current !== null,

  /** Load tokens without re-persisting (used on startup). */
  hydrate(tokens: Tokens | null): void {
    current = tokens;
  },

  /** Update tokens and persist them. */
  async setTokens(tokens: Tokens): Promise<void> {
    current = tokens;
    await persistHandler?.(tokens);
  },

  /** Clear tokens and remove them from storage. */
  async clear(): Promise<void> {
    current = null;
    await persistHandler?.(null);
  },

  setPersistHandler(handler: (tokens: Tokens | null) => Promise<void>): void {
    persistHandler = handler;
  },

  setAuthExpiredHandler(handler: () => void): void {
    authExpiredHandler = handler;
  },

  notifyAuthExpired(): void {
    authExpiredHandler?.();
  },
};
