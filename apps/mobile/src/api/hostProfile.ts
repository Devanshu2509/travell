import { apiRequest } from './client';
import type { MyHostProfile, UpdateHostProfileInput } from './types';

/** The host's own profile — read, edit, publish. Requires an approved host. */
export const hostProfileApi = {
  getMine(): Promise<MyHostProfile> {
    return apiRequest('/me/host-profile', { auth: true });
  },

  update(input: UpdateHostProfileInput): Promise<MyHostProfile> {
    return apiRequest('/me/host-profile', { method: 'PATCH', body: input, auth: true });
  },

  publish(): Promise<MyHostProfile> {
    return apiRequest('/me/host-profile/publish', { method: 'POST', auth: true });
  },
};
