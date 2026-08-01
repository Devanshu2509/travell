import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { HostProfileResponse } from './host-response';
import { HostsService } from './hosts.service';

/**
 * Read-only host endpoints. `:id` is validated as a UUID before it reaches the
 * service. Only PUBLISHED profiles are returned (drafts stay hidden).
 */
@UseGuards(JwtAuthGuard)
@Controller('hosts')
export class HostsController {
  constructor(private readonly hostsService: HostsService) {}

  @Get(':id')
  getById(@Param('id', ParseUUIDPipe) id: string): Promise<HostProfileResponse> {
    return this.hostsService.getHostById(id);
  }
}
