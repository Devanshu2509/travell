import { apiRequest } from './client';
import type { BookingDetail, BookingSummary, CreateBookingInput, RejectReasonCode } from './types';

export const bookingsApi = {
  /** Traveller submits a booking request to a host. */
  create(input: CreateBookingInput): Promise<BookingDetail> {
    return apiRequest('/bookings', { method: 'POST', body: input, auth: true });
  },

  /** Bookings I requested as a traveller. */
  listMine(): Promise<BookingSummary[]> {
    return apiRequest('/bookings/me', { auth: true });
  },

  /** Requests addressed to me as a host. */
  listForHost(): Promise<BookingSummary[]> {
    return apiRequest('/bookings/host', { auth: true });
  },

  getById(id: string): Promise<BookingDetail> {
    return apiRequest(`/bookings/${id}`, { auth: true });
  },

  /** Host accepts, optionally attaching practical guidance for the traveller. */
  accept(id: string, note?: string): Promise<BookingDetail> {
    return apiRequest(`/bookings/${id}/accept`, {
      method: 'POST',
      body: note ? { note } : {},
      auth: true,
    });
  },

  /** Host declines with a structured reason (drives analytics) plus optional detail. */
  reject(id: string, reasonCode: RejectReasonCode, reasonNote?: string): Promise<BookingDetail> {
    return apiRequest(`/bookings/${id}/reject`, {
      method: 'POST',
      body: reasonNote ? { reasonCode, reasonNote } : { reasonCode },
      auth: true,
    });
  },
};
