import * as SecureStore from 'expo-secure-store';

import type { User } from '../api/types';

const ACCESS_TOKEN_KEY = 'travell.accessToken';
const REFRESH_TOKEN_KEY = 'travell.refreshToken';
const USER_KEY = 'travell.user';

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * Persists auth state in the device secure store (Keychain / Keystore).
 * Tokens and the cached user survive app restarts so auth can be restored.
 */
export const authStorage = {
  async saveTokens(tokens: StoredTokens): Promise<void> {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken);
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken);
  },

  async loadTokens(): Promise<StoredTokens | null> {
    const accessToken = await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    return accessToken && refreshToken ? { accessToken, refreshToken } : null;
  },

  async clearTokens(): Promise<void> {
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  },

  async saveUser(user: User): Promise<void> {
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
  },

  async loadUser(): Promise<User | null> {
    const raw = await SecureStore.getItemAsync(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  },

  async clearUser(): Promise<void> {
    await SecureStore.deleteItemAsync(USER_KEY);
  },
};
