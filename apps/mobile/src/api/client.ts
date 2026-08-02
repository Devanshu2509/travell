import { session } from './session';
import type { AuthTokens } from './types';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';

/** A parsed backend error (from the standard error envelope). */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
}

interface Envelope {
  status: 'success' | 'error';
  data?: unknown;
  error?: { code: string; message: string };
}

async function rawRequest(
  path: string,
  { method = 'GET', body, auth = false }: RequestOptions,
): Promise<{ ok: boolean; status: number; envelope: Envelope | null }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = session.getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const envelope = (await response.json().catch(() => null)) as Envelope | null;
  return { ok: response.ok, status: response.status, envelope };
}

async function tryRefresh(): Promise<boolean> {
  const refreshToken = session.getRefreshToken();
  if (!refreshToken) {
    return false;
  }
  try {
    const { ok, envelope } = await rawRequest('/auth/refresh', {
      method: 'POST',
      body: { refreshToken },
    });
    if (ok && envelope?.status === 'success') {
      const tokens = envelope.data as AuthTokens;
      await session.setTokens({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      });
      return true;
    }
  } catch {
    // fall through to failure
  }
  return false;
}

/**
 * Single entry point for all HTTP calls: attaches the base URL and auth header,
 * unwraps the success envelope, and — on a 401 for an authenticated request —
 * transparently refreshes the access token once and retries.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let { ok, status, envelope } = await rawRequest(path, options);

  if (status === 401 && options.auth && session.getRefreshToken()) {
    if (await tryRefresh()) {
      ({ ok, status, envelope } = await rawRequest(path, options));
    } else {
      await session.clear();
      session.notifyAuthExpired();
    }
  }

  if (ok && envelope?.status === 'success') {
    return envelope.data as T;
  }

  throw new ApiError(
    envelope?.error?.code ?? 'NETWORK_ERROR',
    envelope?.error?.message ?? 'Something went wrong. Please try again.',
    status,
  );
}
