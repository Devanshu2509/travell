/**
 * Domain event contracts.
 *
 * Events are how a domain announces something happened without knowing who
 * cares. `bookings` publishes; `conversations` (and later notifications,
 * analytics, a realtime gateway) subscribe. This is what keeps the dependency
 * arrow pointing one way — a booking never imports the things that react to it.
 *
 * Delivery is in-process today (`@nestjs/event-emitter`). Moving to a queue
 * later changes the transport, not these contracts, because handlers already
 * take a plain payload and must be safe to re-run.
 */

export const BOOKING_CONFIRMED = 'booking.confirmed';

export const CONVERSATION_MESSAGE_CREATED = 'conversation.message.created';
export const CONVERSATION_MESSAGE_EDITED = 'conversation.message.edited';
export const CONVERSATION_MESSAGE_DELETED = 'conversation.message.deleted';

export const SESSION_VERIFICATION_ISSUED = 'session.verification.issued';
export const SESSION_VERIFICATION_FAILED = 'session.verification.failed';
export const SESSION_VERIFICATION_EXPIRED = 'session.verification.expired';
export const SESSION_STARTED = 'session.started';
export const SESSION_COMPLETED = 'session.completed';

export const REVIEW_AVAILABLE = 'review.available';
export const REVIEW_CREATED = 'review.created';
export const REVIEW_EDITED = 'review.edited';
export const REVIEW_REPLY_CREATED = 'review.reply.created';
export const REVIEW_REMOVED = 'review.removed';
export const CONVERSATION_ARCHIVED = 'conversation.archived';

export const HOST_PROFILE_CREATED = 'host.profile.created';
export const HOST_PROFILE_UPDATED = 'host.profile.updated';
export const HOST_PROFILE_PUBLISHED = 'host.profile.published';
export const HOST_PROFILE_PAUSED = 'host.profile.paused';
export const HOST_PROFILE_UNPUBLISHED = 'host.profile.unpublished';

export const EXPERIENCE_CREATED = 'experience.created';
export const EXPERIENCE_UPDATED = 'experience.updated';
export const EXPERIENCE_DELETED = 'experience.deleted';

/** Payment succeeded and the booking is now CONFIRMED. */
export interface BookingConfirmedEvent {
  bookingId: string;
  hostProfileId: string;
  /** The user behind the host profile — conversations are between people. */
  hostUserId: string;
  travellerId: string;
  reference: string;
  confirmedAt: number;
}

/**
 * A message was persisted. The realtime seam: a future WebSocket/SSE gateway or
 * push worker subscribes here instead of reaching into the conversation service.
 */
export interface ConversationMessageCreatedEvent {
  conversationId: string;
  messageId: string;
  bookingId: string;
  senderId: string;
  /** Who should be told — everyone in the conversation except the sender. */
  recipientIds: string[];
  type: string;
  createdAt: number;
}

/** A message was changed or removed. Consumers reconcile their local copy. */
export interface ConversationMessageChangedEvent {
  conversationId: string;
  messageId: string;
  bookingId: string;
  actorId: string;
  recipientIds: string[];
  changedAt: number;
}

/**
 * Session verification events.
 *
 * The Session Verification domain announces what happened to a booking's
 * check-in/check-out ceremony; Conversation reacts by writing system messages
 * and archiving, and notifications/analytics/rewards can subscribe later
 * without either side changing.
 */
interface SessionEventBase {
  bookingId: string;
  hostUserId: string;
  travellerId: string;
  /** START (check-in) or END (check-out). */
  purpose: 'START' | 'END';
  /** Verification technology used — OTP today. */
  method: string;
}

export interface SessionVerificationIssuedEvent extends SessionEventBase {
  verificationId: string;
  expiresAt: number;
}

export interface SessionVerificationFailedEvent extends SessionEventBase {
  verificationId: string;
  attemptCount: number;
  attemptsRemaining: number;
}

export interface SessionVerificationExpiredEvent extends SessionEventBase {
  verificationId: string;
}

/** Check-in verified — the two parties proved they met. */
export interface SessionStartedEvent extends SessionEventBase {
  verificationId: string;
  startedAt: number;
}

/** Check-out verified — the experience is over and the duration is known. */
export interface SessionCompletedEvent extends SessionEventBase {
  verificationId: string;
  completedAt: number;
  durationMinutes: number;
}

/**
 * Review events.
 *
 * The Trust domain announces reputation changes. Conversation reacts (a review
 * closes the thread); notifications, ranking and moderation subscribe later
 * without Trust knowing they exist.
 */
export interface ReviewAvailableEvent {
  bookingId: string;
  hostUserId: string;
  travellerId: string;
  /** When the chance to review lapses. */
  reviewDeadline: number;
}

export interface ReviewCreatedEvent {
  reviewId: string;
  reference: string;
  bookingId: string;
  hostProfileId: string;
  hostUserId: string;
  travellerId: string;
  overallRating: number;
  createdAt: number;
}

export interface ReviewEditedEvent {
  reviewId: string;
  bookingId: string;
  hostProfileId: string;
  overallRating: number;
  editedAt: number;
}

export interface ReviewReplyCreatedEvent {
  reviewId: string;
  replyId: string;
  bookingId: string;
  hostProfileId: string;
  hostUserId: string;
  travellerId: string;
  createdAt: number;
}

export interface ReviewRemovedEvent {
  reviewId: string;
  bookingId: string;
  hostProfileId: string;
  removedAt: number;
}

/** A conversation was closed. The reason distinguishes reviewed from lapsed. */
export interface ConversationArchivedEvent {
  conversationId: string;
  bookingId: string;
  reason: string;
  archivedAt: number;
}

/**
 * Host dashboard events.
 *
 * Publication changes who is visible in the marketplace, so search indexing,
 * notifications and analytics will all want to know. Emitted with no consumers
 * yet — the seam exists so adding one later needs no change here.
 */
export interface HostProfileEvent {
  hostProfileId: string;
  hostUserId: string;
  status: string;
  at: number;
}

export interface HostExperienceEvent {
  experienceId: string;
  hostProfileId: string;
  hostUserId: string;
  at: number;
}
