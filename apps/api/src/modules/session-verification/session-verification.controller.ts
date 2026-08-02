import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { SessionPurposeQueryDto } from './dto/session-purpose.dto';
import { VerifySessionDto } from './dto/verify-session.dto';
import type { SessionVerificationResponse } from './session-verification-response';
import { SessionVerificationService } from './session-verification.service';

/**
 * Session verification, all host-only.
 *
 * The traveller never calls these: they receive the code and read it out. Every
 * route therefore checks the caller owns the booking's host profile, and no
 * response ever contains the code itself.
 */
@UseGuards(JwtAuthGuard)
@Controller('bookings')
export class SessionVerificationController {
  constructor(private readonly service: SessionVerificationService) {}

  /** Open check-in: booking → CHECK_IN_PENDING and a code goes to the traveller. */
  @Post(':id/start-session')
  @HttpCode(HttpStatus.CREATED)
  startSession(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SessionVerificationResponse> {
    return this.service.startSession(principal.id, id);
  }

  /** Submit the traveller's code: booking → IN_PROGRESS. */
  @Post(':id/verify-start')
  @HttpCode(HttpStatus.OK)
  verifyStart(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifySessionDto,
  ): Promise<SessionVerificationResponse> {
    return this.service.verifyStart(principal.id, id, dto.code);
  }

  /** Open check-out: booking → CHECK_OUT_PENDING and a second code is issued. */
  @Post(':id/end-session')
  @HttpCode(HttpStatus.CREATED)
  endSession(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SessionVerificationResponse> {
    return this.service.endSession(principal.id, id);
  }

  /** Submit the second code: booking → COMPLETED with a server-computed duration. */
  @Post(':id/verify-end')
  @HttpCode(HttpStatus.OK)
  verifyEnd(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifySessionDto,
  ): Promise<SessionVerificationResponse> {
    return this.service.verifyEnd(principal.id, id, dto.code);
  }

  /** The live verification for one end of the session (status + countdown, never the code). */
  @Get(':id/session-verification')
  getActive(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SessionPurposeQueryDto,
  ): Promise<SessionVerificationResponse | null> {
    return this.service.getActive(principal.id, id, query.purpose ?? 'START');
  }
}
