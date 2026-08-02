import { Module } from '@nestjs/common';

import { ExperiencesController } from './experiences.controller';
import { ExperiencesService } from './experiences.service';
import { HostExperiencesService } from './host-experiences.service';

/**
 * Experiences domain. Owns categories + experiences, which are now a host's
 * example activities (portfolio items) rather than top-level products. Serves
 * single-experience detail and exposes category/example reads consumed by the
 * Hosts domain (which owns the host-first Home/Discover feeds).
 */
@Module({
  controllers: [ExperiencesController],
  providers: [ExperiencesService, HostExperiencesService],
  exports: [ExperiencesService, HostExperiencesService],
})
export class ExperiencesModule {}
