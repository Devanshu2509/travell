import { apiRequest } from './client';
import type { HomeFeed } from './types';

export const homeApi = {
  getFeed(): Promise<HomeFeed> {
    return apiRequest('/home', { auth: true });
  },
};
