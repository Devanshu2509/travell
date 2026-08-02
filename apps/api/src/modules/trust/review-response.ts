import type { ReputationSummary } from './review-rules';
import { editWindowRemaining, isEditable } from './review-rules';
import type { ReviewReplyRow, ReviewRow } from './review.schema';

/** The person who wrote a review, as shown publicly. */
export interface ReviewAuthor {
  id: string;
  name: string | null;
  avatarUrl: string | null;
}

export interface ReviewReplyResponse {
  id: string;
  reply: string;
  createdAt: number;
  updatedAt: number;
}

export interface ReviewResponse {
  id: string;
  /** Human-quotable code. The UUID is never shown to users. */
  reference: string;
  bookingId: string;
  hostId: string;
  traveller: ReviewAuthor;
  overallRating: number;
  communicationRating: number | null;
  friendlinessRating: number | null;
  knowledgeRating: number | null;
  punctualityRating: number | null;
  reviewText: string | null;
  wouldBookAgain: boolean | null;
  status: ReviewRow['status'];
  createdAt: number;
  editedAt: number | null;
  /** Whether the author may still revise it, and for how much longer. */
  canEdit: boolean;
  editWindowEndsInMs: number;
  reply: ReviewReplyResponse | null;
}

/** A host's reputation plus their most recent reviews. */
export interface HostReviewsResponse {
  summary: ReputationSummary;
  reviews: ReviewResponse[];
}

export function toReplyResponse(row: ReviewReplyRow): ReviewReplyResponse {
  return {
    id: row.id,
    reply: row.reply,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function toReviewResponse(
  row: ReviewRow,
  traveller: ReviewAuthor,
  reply: ReviewReplyRow | null,
  now: number = Date.now(),
): ReviewResponse {
  return {
    id: row.id,
    reference: row.reference,
    bookingId: row.bookingId,
    hostId: row.hostId,
    traveller,
    overallRating: row.overallRating,
    communicationRating: row.communicationRating,
    friendlinessRating: row.friendlinessRating,
    knowledgeRating: row.knowledgeRating,
    punctualityRating: row.punctualityRating,
    reviewText: row.reviewText,
    wouldBookAgain: row.wouldBookAgain,
    status: row.status,
    createdAt: row.createdAt,
    editedAt: row.editedAt,
    canEdit: isEditable(row, now),
    editWindowEndsInMs: editWindowRemaining(row, now),
    reply: reply ? toReplyResponse(reply) : null,
  };
}
