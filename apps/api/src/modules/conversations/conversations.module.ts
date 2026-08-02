import { Module } from '@nestjs/common';

import { BookingsModule } from '../bookings/bookings.module';
import { HostsModule } from '../hosts/hosts.module';
import { UsersModule } from '../users/users.module';
import { BookingConfirmedListener } from './booking-confirmed.listener';
import { ConversationsController, MessagesController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { SessionEventsListener } from './session-events.listener';

/**
 * Conversation domain — the thread between a traveller and their host.
 *
 * Sits at the end of the chain: Bookings → Payments → Conversation. It reads
 * booking context and participant identities, and it reacts to
 * `booking.confirmed` to open a thread, but it never writes to another domain.
 * Bookings does not import this module and does not know conversations exist.
 */
@Module({
  imports: [BookingsModule, UsersModule, HostsModule],
  controllers: [ConversationsController, MessagesController],
  providers: [ConversationsService, BookingConfirmedListener, SessionEventsListener],
  exports: [ConversationsService],
})
export class ConversationsModule {}
