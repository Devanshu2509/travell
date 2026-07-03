import { apiRequest } from './client';
import type { RequestOtpResult, User } from './types';

/** Account-management calls (Settings). All are authenticated. */
export const accountApi = {
  requestEmailChange(email: string): Promise<RequestOtpResult> {
    return apiRequest('/users/me/email/change-request', {
      method: 'POST',
      body: { email },
      auth: true,
    });
  },

  verifyEmailChange(email: string, code: string): Promise<User> {
    return apiRequest('/users/me/email/verify', {
      method: 'POST',
      body: { email, code },
      auth: true,
    });
  },

  requestPhoneChange(phone: string): Promise<RequestOtpResult> {
    return apiRequest('/users/me/phone/change-request', {
      method: 'POST',
      body: { phone },
      auth: true,
    });
  },

  verifyPhoneChange(phone: string, code: string): Promise<User> {
    return apiRequest('/users/me/phone/verify', {
      method: 'POST',
      body: { phone, code },
      auth: true,
    });
  },

  setPassword(newPassword: string, currentPassword?: string): Promise<User> {
    return apiRequest('/users/me/password', {
      method: 'POST',
      body: { newPassword, currentPassword },
      auth: true,
    });
  },

  requestDeletion(): Promise<User> {
    return apiRequest('/users/me/delete-request', { method: 'POST', auth: true });
  },
};
