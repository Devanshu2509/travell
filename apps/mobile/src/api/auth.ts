import { apiRequest } from './client';
import type { AuthTokens, OtpChannel, RequestOtpResult, VerifyOtpResult } from './types';

export const authApi = {
  requestOtp(channel: OtpChannel, identifier: string): Promise<RequestOtpResult> {
    return apiRequest('/auth/otp/request', {
      method: 'POST',
      body: { channel, identifier },
    });
  },

  verifyOtp(channel: OtpChannel, identifier: string, code: string): Promise<VerifyOtpResult> {
    return apiRequest('/auth/otp/verify', {
      method: 'POST',
      body: { channel, identifier, code },
    });
  },

  loginWithPassword(email: string, password: string): Promise<VerifyOtpResult> {
    return apiRequest('/auth/password/login', {
      method: 'POST',
      body: { email, password },
    });
  },

  refresh(refreshToken: string): Promise<AuthTokens> {
    return apiRequest('/auth/refresh', { method: 'POST', body: { refreshToken } });
  },

  logout(refreshToken: string): Promise<{ message: string }> {
    return apiRequest('/auth/logout', { method: 'POST', body: { refreshToken }, auth: true });
  },
};
