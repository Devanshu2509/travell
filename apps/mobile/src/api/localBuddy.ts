import { apiRequest } from './client';
import type { HostApplication, SaveStepInput } from './types';

export const localBuddyApi = {
  getApplication(): Promise<HostApplication> {
    return apiRequest('/host-application', { auth: true });
  },

  startApplication(): Promise<HostApplication> {
    return apiRequest('/host-application/start', { method: 'POST', auth: true });
  },

  saveStep(input: SaveStepInput): Promise<HostApplication> {
    return apiRequest('/host-application', { method: 'PATCH', body: input, auth: true });
  },

  submitApplication(): Promise<HostApplication> {
    return apiRequest('/host-application/submit', { method: 'POST', auth: true });
  },
};
