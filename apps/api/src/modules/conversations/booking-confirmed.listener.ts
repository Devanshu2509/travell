import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

import { BOOKING_CONFIRMED, type BookingConfirmedEvent } from '../../common/events/domain-events';
import { ConversationsService } from './conversations.service';

/**
 * Opens the conversation when a booking is confirmed.
 *
 * This listener is the *only* way a conversation comes into existence — there is
 * no create endpoint — which is how "chat unlocks only after payment" holds
 * structurally: no payment, no CONFIRMED, no event, no thread.
 *
 * It lives in the Conversation module so the dependency points the right way:
 * Bookings announces and knows nothing about who listens.
 */
@Injectable()
export class BookingConfirmedListener {
  private readonly logger = new Logger(BookingConfirmedListener.name);

  constructor(private readonly conversationsService: ConversationsService) {}

  @OnEvent(BOOKING_CONFIRMED, { async: true })
  async handle(event: BookingConfirmedEvent): Promise<void> {
    try {
      await this.conversationsService.openForConfirmedBooking({
        bookingId: event.bookingId,
        hostProfileId: event.hostProfileId,
        hostUserId: event.hostUserId,
        travellerId: event.travellerId,
      });
    } catch (error) {
      // A failed conversation must never roll back a paid booking. The handler
      // is idempotent, so a later retry (or redelivery) recovers cleanly.
      this.logger.error(
        { err: error, bookingId: event.bookingId },
        'Failed to open conversation for confirmed booking',
      );
    }
  }
}
