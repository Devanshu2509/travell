import { apiRequest } from './client';
import type { CreateReviewInput, HostReviews, Review } from './types';

/** Reviews belong to hosts and require a completed booking. */
export const reviewsApi = {
  create(input: CreateReviewInput): Promise<Review> {
    return apiRequest('/reviews', { method: 'POST', body: input, auth: true });
  },

  update(id: string, input: Omit<CreateReviewInput, 'bookingId'>): Promise<Review> {
    return apiRequest(`/reviews/${id}`, { method: 'PATCH', body: input, auth: true });
  },

  listMine(): Promise<Review[]> {
    return apiRequest('/reviews/me', { auth: true });
  },

  getById(id: string): Promise<Review> {
    return apiRequest(`/reviews/${id}`, { auth: true });
  },

  /** The host's single public response to a review. */
  reply(id: string, reply: string): Promise<Review> {
    return apiRequest(`/reviews/${id}/reply`, { method: 'POST', body: { reply }, auth: true });
  },

  /** A host's reputation summary plus their reviews, newest first. */
  listForHost(hostId: string): Promise<HostReviews> {
    return apiRequest(`/hosts/${hostId}/reviews`, { auth: true });
  },
};
