import { apiRequest } from './client';
import type { SessionVerification, VerificationPurpose } from './types';

/**
 * Session verification — host-only. The traveller receives the code out of band
 * and reads it out; no endpoint here ever returns it.
 */
export const sessionVerificationApi = {
  startSession(bookingId: string): Promise<SessionVerification> {
    return apiRequest(`/bookings/${bookingId}/start-session`, { method: 'POST', auth: true });
  },

  verifyStart(bookingId: string, code: string): Promise<SessionVerification> {
    return apiRequest(`/bookings/${bookingId}/verify-start`, {
      method: 'POST',
      body: { code },
      auth: true,
    });
  },

  endSession(bookingId: string): Promise<SessionVerification> {
    return apiRequest(`/bookings/${bookingId}/end-session`, { method: 'POST', auth: true });
  },

  verifyEnd(bookingId: string, code: string): Promise<SessionVerification> {
    return apiRequest(`/bookings/${bookingId}/verify-end`, {
      method: 'POST',
      body: { code },
      auth: true,
    });
  },

  getActive(bookingId: string, purpose: VerificationPurpose): Promise<SessionVerification | null> {
    return apiRequest(`/bookings/${bookingId}/session-verification?purpose=${purpose}`, {
      auth: true,
    });
  },
};
