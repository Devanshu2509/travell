import { Module } from '@nestjs/common';

import { ExperiencesController } from './experiences.controller';
import { HomeController } from './home.controller';
import { ExperiencesService } from './experiences.service';

/**
 * Experiences domain. Owns categories + experiences and serves the Home feed.
 * Reads the database directly via the global DRIZZLE provider; no cross-domain
 * dependencies yet.
 */
@Module({
  controllers: [HomeController, ExperiencesController],
  providers: [ExperiencesService],
  exports: [ExperiencesService],
})
export class ExperiencesModule {}
