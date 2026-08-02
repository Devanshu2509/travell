import { Module } from '@nestjs/common';

import { ExperiencesModule } from '../experiences/experiences.module';
import { HostsModule } from '../hosts/hosts.module';
import { UsersModule } from '../users/users.module';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';

/**
 * Bookings domain — the contract between a traveller and a host.
 *
 * Imports Hosts (verify the host is bookable, resolve host identity), Users
 * (resolve traveller identity) and Experiences (validate an optional example
 * attachment). It deliberately does not import Payments, Messaging or Trust:
 * the dependency arrow points inward, so those domains react to booking events
 * rather than the booking aggregate depending on them (design doc §2.1).
 *
 * On confirmation it publishes `booking.confirmed`; the Conversation domain
 * subscribes. Bookings does not know that conversations exist.
 */
@Module({
  imports: [HostsModule, UsersModule, ExperiencesModule],
  controllers: [BookingsController],
  providers: [BookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
