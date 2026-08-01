import { apiRequest } from './client';
import type { DiscoverData } from './types';

export const discoverApi = {
  getDiscover(): Promise<DiscoverData> {
    return apiRequest('/discover', { auth: true });
  },
};
