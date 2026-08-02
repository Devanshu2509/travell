import { apiRequest } from './client';
import type { HostDashboard, HostExperience, HostExperienceInput, MyHostProfile } from './types';

/** The host's operating surface. Every call requires an approved host. */
export const hostDashboardApi = {
  get(): Promise<HostDashboard> {
    return apiRequest('/me/host-dashboard', { auth: true });
  },
};

/** Publication lifecycle for the host's own profile. */
export const hostProfileLifecycleApi = {
  publish(): Promise<MyHostProfile> {
    return apiRequest('/me/host-profile/publish', { method: 'POST', auth: true });
  },
  pause(): Promise<MyHostProfile> {
    return apiRequest('/me/host-profile/pause', { method: 'POST', auth: true });
  },
  resume(): Promise<MyHostProfile> {
    return apiRequest('/me/host-profile/resume', { method: 'POST', auth: true });
  },
  unpublish(): Promise<MyHostProfile> {
    return apiRequest('/me/host-profile/unpublish', { method: 'POST', auth: true });
  },
};

/** The host's example experiences — their portfolio, not bookable products. */
export const hostExperiencesApi = {
  list(): Promise<HostExperience[]> {
    return apiRequest('/me/experiences', { auth: true });
  },
  create(input: HostExperienceInput): Promise<HostExperience> {
    return apiRequest('/me/experiences', { method: 'POST', body: input, auth: true });
  },
  update(id: string, input: Partial<HostExperienceInput>): Promise<HostExperience> {
    return apiRequest(`/me/experiences/${id}`, { method: 'PATCH', body: input, auth: true });
  },
  archive(id: string): Promise<HostExperience> {
    return apiRequest(`/me/experiences/${id}/archive`, { method: 'POST', auth: true });
  },
  restore(id: string): Promise<HostExperience> {
    return apiRequest(`/me/experiences/${id}/restore`, { method: 'POST', auth: true });
  },
  remove(id: string): Promise<void> {
    return apiRequest(`/me/experiences/${id}`, { method: 'DELETE', auth: true });
  },
  reorder(experienceIds: string[]): Promise<HostExperience[]> {
    return apiRequest('/me/experiences/order', {
      method: 'PUT',
      body: { experienceIds },
      auth: true,
    });
  },
};
