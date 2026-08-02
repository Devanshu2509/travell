import { apiRequest } from './client';
import type { Payment } from './types';

/**
 * Payment for a booking. `complete` and `fail` stand in for a gateway's
 * callbacks until a real provider is integrated.
 */
export const paymentsApi = {
  /** The current payment, or null if none has been started. */
  getForBooking(bookingId: string): Promise<Payment | null> {
    return apiRequest(`/payments/${bookingId}`, { auth: true });
  },

  create(bookingId: string): Promise<Payment> {
    return apiRequest(`/payments/${bookingId}/create`, { method: 'POST', auth: true });
  },

  complete(bookingId: string): Promise<Payment> {
    return apiRequest(`/payments/${bookingId}/complete`, { method: 'POST', auth: true });
  },

  fail(bookingId: string, reason?: string): Promise<Payment> {
    return apiRequest(`/payments/${bookingId}/fail`, {
      method: 'POST',
      body: reason ? { reason } : {},
      auth: true,
    });
  },
};
