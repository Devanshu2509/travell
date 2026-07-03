import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { authApi } from '../api/auth';
import { session } from '../api/session';
import type { User, VerifyOtpResult } from '../api/types';
import { usersApi } from '../api/users';
import { authStorage } from './authStorage';

type Status = 'loading' | 'unauthenticated' | 'authenticated';

interface AuthContextValue {
  status: Status;
  user: User | null;
  /** Complete sign-in after a successful OTP verification. */
  signIn: (result: VerifyOtpResult) => Promise<void>;
  /** Replace the cached user (e.g. after profile / guidelines updates). */
  setUser: (user: User) => void;
  /** Re-fetch the current user from the backend. */
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUserState] = useState<User | null>(null);

  const setUser = useCallback((next: User) => {
    setUserState(next);
    void authStorage.saveUser(next);
  }, []);

  const refreshUser = useCallback(async () => {
    const fresh = await usersApi.getMe();
    setUser(fresh);
  }, [setUser]);

  const signIn = useCallback(async (result: VerifyOtpResult) => {
    await session.setTokens({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
    const fresh = await usersApi.getMe();
    await authStorage.saveUser(fresh);
    setUserState(fresh);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = session.getRefreshToken();
    if (refreshToken) {
      await authApi.logout(refreshToken).catch(() => undefined);
    }
    await session.clear();
    await authStorage.clearUser();
    setUserState(null);
    setStatus('unauthenticated');
  }, []);

  // One-time startup: wire the client's storage/expiry hooks and restore session.
  useEffect(() => {
    let active = true;

    session.setPersistHandler((tokens) =>
      tokens ? authStorage.saveTokens(tokens) : authStorage.clearTokens(),
    );
    session.setAuthExpiredHandler(() => {
      if (!active) {
        return;
      }
      void authStorage.clearUser();
      setUserState(null);
      setStatus('unauthenticated');
    });

    void (async () => {
      const tokens = await authStorage.loadTokens();
      if (!tokens) {
        if (active) {
          setStatus('unauthenticated');
        }
        return;
      }
      session.hydrate(tokens);
      try {
        const fresh = await usersApi.getMe();
        await authStorage.saveUser(fresh);
        if (active) {
          setUserState(fresh);
          setStatus('authenticated');
        }
      } catch {
        await session.clear();
        await authStorage.clearUser();
        if (active) {
          setStatus('unauthenticated');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, signIn, setUser, refreshUser, logout }),
    [status, user, signIn, setUser, refreshUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
