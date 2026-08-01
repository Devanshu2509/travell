import { Module } from '@nestjs/common';

import { ExperiencesModule } from '../experiences/experiences.module';
import { DiscoverController } from './discover.controller';
import { HomeController } from './home.controller';
import { HostsController } from './hosts.controller';
import { HostsService } from './hosts.service';

/**
 * Hosts domain — the primary marketplace entity. Owns host_profiles and serves
 * the Home feed, Discover list and Host Profile. Imports the Experiences module
 * to compose category (specialty) and example-experience reads without reaching
 * into that domain's tables directly. Exports HostsService so the Hosting
 * (application) domain can prefill a draft profile on approval.
 */
@Module({
  imports: [ExperiencesModule],
  controllers: [HomeController, DiscoverController, HostsController],
  providers: [HostsService],
  exports: [HostsService],
})
export class HostsModule {}
