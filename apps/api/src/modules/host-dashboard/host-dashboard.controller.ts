import { Controller, Get, UseGuards } from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import type { HostDashboardResponse } from './host-dashboard.service';
import { HostDashboardService } from './host-dashboard.service';

/**
 * The host's dashboard. A single read that assembles everything the home screen
 * shows, so the client makes one call rather than six. Approved hosts only —
 * a traveller receives 403.
 */
@UseGuards(JwtAuthGuard)
@Controller('me/host-dashboard')
export class HostDashboardController {
  constructor(private readonly dashboard: HostDashboardService) {}

  @Get()
  get(@CurrentUser() principal: AuthenticatedUser): Promise<HostDashboardResponse> {
    return this.dashboard.getDashboard(principal.id);
  }
}
