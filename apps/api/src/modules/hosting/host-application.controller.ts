import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { ApplicantApplicationResponse } from './host-application-response';
import { HostApplicationService } from './host-application.service';
import { SaveStepDto } from './dto/save-step.dto';

/**
 * The applicant's own Host application. All routes act on the caller's
 * application (resolved by user id from the token).
 */
@UseGuards(JwtAuthGuard)
@Controller('host-application')
export class HostApplicationController {
  constructor(private readonly service: HostApplicationService) {}

  /** Current application, or a synthetic NOT_STARTED shape. */
  @Get()
  get(@CurrentUser() user: AuthenticatedUser): Promise<ApplicantApplicationResponse> {
    return this.service.getForUser(user.id);
  }

  /** Begin an application (idempotent — returns the existing one if present). */
  @Post('start')
  @HttpCode(HttpStatus.OK)
  start(@CurrentUser() user: AuthenticatedUser): Promise<ApplicantApplicationResponse> {
    return this.service.start(user.id);
  }

  /** Autosave a step (section data / current step / progress). */
  @Patch()
  saveStep(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SaveStepDto,
  ): Promise<ApplicantApplicationResponse> {
    return this.service.saveStep(user.id, dto);
  }

  /** Validate and submit (or resubmit after changes were requested). */
  @Post('submit')
  @HttpCode(HttpStatus.OK)
  submit(@CurrentUser() user: AuthenticatedUser): Promise<ApplicantApplicationResponse> {
    return this.service.submit(user.id);
  }
}
