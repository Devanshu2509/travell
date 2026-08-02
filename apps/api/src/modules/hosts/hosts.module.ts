import { Module } from '@nestjs/common';

import { ExperiencesModule } from '../experiences/experiences.module';
import { UsersModule } from '../users/users.module';
import { DiscoverController } from './discover.controller';
import { HomeController } from './home.controller';
import { HostsController } from './hosts.controller';
import { HostsService } from './hosts.service';
import { MeHostProfileController } from './me-host-profile.controller';

/**
 * Hosts domain — the primary marketplace entity. Owns host_profiles and
 * host_specialties, and serves the Home feed, Discover list, public Host Profile
 * and the host's own profile editor. Imports Experiences to compose category
 * (specialty) and example-experience reads, and Users to check `host_status`
 * before allowing profile management — neither domain's tables are touched
 * directly. Exports HostsService so the Hosting (application) domain can prefill
 * a draft profile on approval. Host-facing profile management (edit, publish,
 * pause) lives on `MeHostProfileController`.
 */
@Module({
  imports: [ExperiencesModule, UsersModule],
  controllers: [HomeController, DiscoverController, HostsController, MeHostProfileController],
  providers: [HostsService],
  exports: [HostsService],
})
export class HostsModule {}
