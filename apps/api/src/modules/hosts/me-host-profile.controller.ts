import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import type { MyHostProfileResponse } from './host-response';
import { HostsService } from './hosts.service';

/**
 * The host's own profile — read, edit, publish. Separate from the public
 * `/hosts/:id` read: this is the owner's view (it exposes lifecycle state and
 * returns DRAFT profiles), and every route requires an APPROVED host.
 */
@UseGuards(JwtAuthGuard)
@Controller('me/host-profile')
export class MeHostProfileController {
  constructor(private readonly hostsService: HostsService) {}

  @Get()
  getMine(@CurrentUser() principal: AuthenticatedUser): Promise<MyHostProfileResponse> {
    return this.hostsService.getMyProfile(principal.id);
  }

  /** Partial update — only the fields the host changed. */
  @Patch()
  update(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<MyHostProfileResponse> {
    return this.hostsService.updateMyProfile(principal.id, body);
  }

  /** Full replace — every field must be present, so a clear is explicit. */
  @Put()
  replace(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<MyHostProfileResponse> {
    return this.hostsService.replaceMyProfile(principal.id, body);
  }

  /** DRAFT/PAUSED → PUBLISHED. Idempotent; 400 with the checklist if incomplete. */
  @Post('publish')
  @HttpCode(HttpStatus.OK)
  publish(@CurrentUser() principal: AuthenticatedUser): Promise<MyHostProfileResponse> {
    return this.hostsService.publishMyProfile(principal.id);
  }

  /** PUBLISHED → PAUSED. Stops appearing in the marketplace without unpublishing. */
  @Post('pause')
  @HttpCode(HttpStatus.OK)
  pause(@CurrentUser() principal: AuthenticatedUser): Promise<MyHostProfileResponse> {
    return this.hostsService.pauseMyProfile(principal.id);
  }

  /** PAUSED → PUBLISHED. */
  @Post('resume')
  @HttpCode(HttpStatus.OK)
  resume(@CurrentUser() principal: AuthenticatedUser): Promise<MyHostProfileResponse> {
    return this.hostsService.resumeMyProfile(principal.id);
  }

  /** PUBLISHED → DRAFT. Off the marketplace entirely. */
  @Post('unpublish')
  @HttpCode(HttpStatus.OK)
  unpublish(@CurrentUser() principal: AuthenticatedUser): Promise<MyHostProfileResponse> {
    return this.hostsService.unpublishMyProfile(principal.id);
  }
}
