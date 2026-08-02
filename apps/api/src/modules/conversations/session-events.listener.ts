import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';

import {
  REVIEW_AVAILABLE,
  REVIEW_CREATED,
  REVIEW_REPLY_CREATED,
  SESSION_COMPLETED,
  SESSION_STARTED,
  SESSION_VERIFICATION_ISSUED,
  type ReviewAvailableEvent,
  type ReviewCreatedEvent,
  type ReviewReplyCreatedEvent,
  type SessionCompletedEvent,
  type SessionStartedEvent,
  type SessionVerificationIssuedEvent,
} from '../../common/events/domain-events';
import { BookingsService } from '../bookings/bookings.service';
import { reviewDeadline } from '../trust/review-rules';
import { ConversationsService } from './conversations.service';

/**
 * Narrates the session inside the conversation.
 *
 * Session Verification announces milestones; this listener turns them into
 * ordinary SYSTEM messages so the thread reads as one continuous story, and
 * archives the conversation once the trip is over. Session Verification knows
 * nothing about conversations — the arrow points this way only.
 */
@Injectable()
export class SessionEventsListener {
  private readonly logger = new Logger(SessionEventsListener.name);

  constructor(
    private readonly conversationsService: ConversationsService,
    private readonly bookingsService: BookingsService,
    private readonly events: EventEmitter2,
  ) {}

  @OnEvent(SESSION_VERIFICATION_ISSUED, { async: true })
  async onIssued(event: SessionVerificationIssuedEvent): Promise<void> {
    await this.narrate(event.bookingId, () =>
      event.purpose === 'START'
        ? 'Your host started check-in. Share the code sent to you to begin.'
        : 'Your host started check-out. Share the code sent to you to finish.',
    );
  }

  @OnEvent(SESSION_STARTED, { async: true })
  async onStarted(event: SessionStartedEvent): Promise<void> {
    await this.narrate(event.bookingId, () => 'Experience started — enjoy your time together!');
  }

  /**
   * Completion opens the review window — it does **not** close the thread.
   *
   * The two of them may still need to settle something after the trip, and a
   * traveller writing a review often wants to check a detail first. The
   * conversation stays ACTIVE until the review lands or the window lapses.
   */
  @OnEvent(SESSION_COMPLETED, { async: true })
  async onCompleted(event: SessionCompletedEvent): Promise<void> {
    try {
      await this.conversationsService.appendSystemMessage(
        event.bookingId,
        `Experience completed — ${event.durationMinutes} minutes together.`,
      );
      await this.conversationsService.appendSystemMessage(
        event.bookingId,
        'You can now leave a review for your host.',
      );

      const booking = await this.bookingsService.findRowById(event.bookingId);
      const available: ReviewAvailableEvent = {
        bookingId: event.bookingId,
        hostUserId: event.hostUserId,
        travellerId: event.travellerId,
        reviewDeadline: booking?.actualCompletedAt
          ? reviewDeadline(booking.actualCompletedAt)
          : event.completedAt,
      };
      this.events.emit(REVIEW_AVAILABLE, available);
    } catch (error) {
      // Narration must never undo a verified session.
      this.logger.error(
        { err: error, bookingId: event.bookingId },
        'Failed to narrate session completion',
      );
    }
  }

  /** A submitted review closes the thread — the trip is fully wrapped up. */
  @OnEvent(REVIEW_CREATED, { async: true })
  async onReviewCreated(event: ReviewCreatedEvent): Promise<void> {
    try {
      await this.conversationsService.appendSystemMessage(
        event.bookingId,
        'Review submitted — thanks for sharing your experience.',
      );
      await this.conversationsService.archiveForBooking(event.bookingId, 'Review submitted.');
    } catch (error) {
      this.logger.error(
        { err: error, bookingId: event.bookingId },
        'Failed to close conversation after review',
      );
    }
  }

  /** The host's reply is the last thing said in the thread. */
  @OnEvent(REVIEW_REPLY_CREATED, { async: true })
  async onReviewReply(event: ReviewReplyCreatedEvent): Promise<void> {
    await this.narrate(event.bookingId, () => 'Your host replied to your review.');
  }

  private async narrate(bookingId: string, content: () => string): Promise<void> {
    try {
      await this.conversationsService.appendSystemMessage(bookingId, content());
    } catch (error) {
      this.logger.error({ err: error, bookingId }, 'Failed to append session system message');
    }
  }
}
