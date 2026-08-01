import { Controller, Get, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { HostDiscoverResponse } from './host-response';
import { HostsService } from './hosts.service';

/**
 * The Discover screen's single read endpoint: all specialties + every published
 * host. Requires a valid access token.
 */
@UseGuards(JwtAuthGuard)
@Controller('discover')
export class DiscoverController {
  constructor(private readonly hostsService: HostsService) {}

  @Get()
  getDiscover(): Promise<HostDiscoverResponse> {
    return this.hostsService.getDiscover();
  }
}
