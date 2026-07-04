import { Controller, Get, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { HomeFeedResponse } from './experience-response';
import { ExperiencesService } from './experiences.service';

/**
 * The Home feed. A single read endpoint that assembles the sections the mobile
 * Home screen renders. Requires a valid access token (the feed lives behind the
 * authenticated app shell).
 */
@UseGuards(JwtAuthGuard)
@Controller('home')
export class HomeController {
  constructor(private readonly experiencesService: ExperiencesService) {}

  @Get()
  getHome(): Promise<HomeFeedResponse> {
    return this.experiencesService.getHomeFeed();
  }
}
