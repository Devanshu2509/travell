import { Controller, Get, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { HostHomeFeedResponse } from './host-response';
import { HostsService } from './hosts.service';

/**
 * The Home feed. A single read endpoint that assembles the host-first sections
 * the mobile Home screen renders. Requires a valid access token (the feed lives
 * behind the authenticated app shell).
 */
@UseGuards(JwtAuthGuard)
@Controller('home')
export class HomeController {
  constructor(private readonly hostsService: HostsService) {}

  @Get()
  getHome(): Promise<HostHomeFeedResponse> {
    return this.hostsService.getHomeFeed();
  }
}
