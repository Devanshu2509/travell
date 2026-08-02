import { Module } from '@nestjs/common';

import { BookingsModule } from '../bookings/bookings.module';
import { HostsModule } from '../hosts/hosts.module';
import { UsersModule } from '../users/users.module';
import { HostReviewsController, ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';

/**
 * Trust domain — reviews and the reputation computed from them.
 *
 * Sits at the end of the chain: a review requires a COMPLETED booking, which
 * requires payment and a verified session. Trust reads Bookings, Hosts and Users
 * and writes to none of them; it announces review events so Conversation (and
 * later notifications, ranking, moderation) can react.
 *
 * Reputation is deliberately computed on read rather than denormalised onto the
 * host profile — see `computeReputation`.
 */
@Module({
  imports: [BookingsModule, HostsModule, UsersModule],
  controllers: [ReviewsController, HostReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class TrustModule {}
