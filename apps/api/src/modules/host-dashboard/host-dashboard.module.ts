import { Module } from '@nestjs/common';

import { ExperiencesModule } from '../experiences/experiences.module';
import { HostsModule } from '../hosts/hosts.module';
import { HostDashboardController } from './host-dashboard.controller';
import { HostDashboardService } from './host-dashboard.service';
import { HostExperiencesController } from './host-experiences.controller';

/**
 * The host's operating surface: the dashboard read plus management of their own
 * example experiences.
 *
 * It sits at the top of the dependency graph — nothing imports it — which is
 * what lets it compose across Hosts, Experiences, Bookings, Trust and
 * Conversations without creating a cycle. It only ever reads from those domains;
 * writes stay with whoever owns the data.
 */
@Module({
  imports: [HostsModule, ExperiencesModule],
  controllers: [HostDashboardController, HostExperiencesController],
  providers: [HostDashboardService],
})
export class HostDashboardModule {}
