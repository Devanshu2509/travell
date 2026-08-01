import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { ReviewApplicationResponse } from './host-application-response';
import { HostApplicationService } from './host-application.service';
import { ApproveDto, RejectDto, RequestChangesDto } from './dto/review.dto';

/**
 * Reviewer-facing endpoints (Approve / Reject / Request Changes). Backend
 * support only — no admin panel this milestone.
 *
 * SECURITY / TODO: these are currently protected only by JwtAuthGuard plus a
 * self-review block in the service. Before production they MUST be gated by an
 * admin/RBAC guard — no role system exists yet, so it is intentionally deferred.
 */
@UseGuards(JwtAuthGuard)
@Controller('host-applications')
export class HostApplicationReviewController {
  constructor(private readonly service: HostApplicationService) {}

  /** Review queue: all applications, newest submissions first. */
  @Get()
  list(): Promise<ReviewApplicationResponse[]> {
    return this.service.listForReview();
  }

  @Get(':id')
  getOne(@Param('id', ParseUUIDPipe) id: string): Promise<ReviewApplicationResponse> {
    return this.service.getForReview(id);
  }

  /** Claim an application for review (sets assignedTo; status unchanged). */
  @Post(':id/assign')
  @HttpCode(HttpStatus.OK)
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ReviewApplicationResponse> {
    return this.service.assign(user.id, id);
  }

  @Post(':id/start-review')
  @HttpCode(HttpStatus.OK)
  startReview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ReviewApplicationResponse> {
    return this.service.startReview(user.id, id);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveDto,
  ): Promise<ReviewApplicationResponse> {
    return this.service.approve(user.id, id, dto.note);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectDto,
  ): Promise<ReviewApplicationResponse> {
    return this.service.reject(user.id, id, dto.reason);
  }

  @Post(':id/request-changes')
  @HttpCode(HttpStatus.OK)
  requestChanges(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RequestChangesDto,
  ): Promise<ReviewApplicationResponse> {
    return this.service.requestChanges(user.id, id, dto.comment);
  }
}
