import { apiRequest } from './client';
import type { CompleteProfileInput, UpdateProfileInput, User } from './types';

export const usersApi = {
  getMe(): Promise<User> {
    return apiRequest('/users/me', { auth: true });
  },

  completeProfile(input: CompleteProfileInput): Promise<User> {
    return apiRequest('/users/me/profile', { method: 'PATCH', body: input, auth: true });
  },

  updateProfile(input: UpdateProfileInput): Promise<User> {
    return apiRequest('/users/me/profile', { method: 'PATCH', body: input, auth: true });
  },

  acceptGuidelines(): Promise<User> {
    return apiRequest('/users/me/accept-guidelines', { method: 'POST', auth: true });
  },
};
