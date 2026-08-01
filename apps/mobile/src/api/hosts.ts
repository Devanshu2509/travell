import { apiRequest } from './client';
import type { HostProfile } from './types';

export const hostsApi = {
  getById(id: string): Promise<HostProfile> {
    return apiRequest(`/hosts/${id}`, { auth: true });
  },
};
