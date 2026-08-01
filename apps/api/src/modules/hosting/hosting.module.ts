import { Module } from '@nestjs/common';

import { HostsModule } from '../hosts/hosts.module';
import { UsersModule } from '../users/users.module';
import { HostApplicationController } from './host-application.controller';
import { HostApplicationReviewController } from './host-application-review.controller';
import { HostApplicationService } from './host-application.service';

/**
 * Hosting domain. Owns the Host application workflow (apply → review →
 * decision). Reads the database directly via the global DRIZZLE provider,
 * delegates the user's approved-host flag to UsersService, and on approval asks
 * HostsService to prefill a draft public profile the host will later publish.
 */
@Module({
  imports: [UsersModule, HostsModule],
  controllers: [HostApplicationController, HostApplicationReviewController],
  providers: [HostApplicationService],
  exports: [HostApplicationService],
})
export class HostingModule {}
