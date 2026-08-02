import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { HostsService } from '../hosts/hosts.service';
import type { HostExperienceResponse } from '../experiences/host-experiences.service';
import { HostExperiencesService } from '../experiences/host-experiences.service';
import { ReorderExperiencesDto } from './dto/reorder-experiences.dto';

/**
 * A host managing their own example experiences.
 *
 * Every route resolves the caller's host profile first, so ownership is
 * established before anything is read or written — an id from the URL never
 * decides what a host may touch. Non-approved users are rejected by
 * `requireApprovedHostProfile`.
 */
@UseGuards(JwtAuthGuard)
@Controller('me/experiences')
export class HostExperiencesController {
  constructor(
    private readonly hostExperiences: HostExperiencesService,
    private readonly hostsService: HostsService,
  ) {}

  @Get()
  async list(@CurrentUser() principal: AuthenticatedUser): Promise<HostExperienceResponse[]> {
    const profile = await this.hostsService.requireApprovedHostProfile(principal.id);
    return this.hostExperiences.list(profile.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() body: unknown,
  ): Promise<HostExperienceResponse> {
    const profile = await this.hostsService.requireApprovedHostProfile(principal.id);
    return this.hostExperiences.create(profile.id, principal.id, body);
  }

  /** Set the display order of the host's portfolio. Declared before `:id`. */
  @Put('order')
  @HttpCode(HttpStatus.OK)
  async reorder(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() body: ReorderExperiencesDto,
  ): Promise<HostExperienceResponse[]> {
    const profile = await this.hostsService.requireApprovedHostProfile(principal.id);
    return this.hostExperiences.reorder(profile.id, body.experienceIds);
  }

  @Get(':id')
  async getById(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<HostExperienceResponse> {
    const profile = await this.hostsService.requireApprovedHostProfile(principal.id);
    return this.hostExperiences.getById(profile.id, id);
  }

  @Patch(':id')
  async update(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<HostExperienceResponse> {
    const profile = await this.hostsService.requireApprovedHostProfile(principal.id);
    return this.hostExperiences.update(profile.id, principal.id, id, body);
  }

  /** Hide it from the profile without losing it. */
  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  async archive(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<HostExperienceResponse> {
    const profile = await this.hostsService.requireApprovedHostProfile(principal.id);
    return this.hostExperiences.archive(profile.id, principal.id, id);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  async restore(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<HostExperienceResponse> {
    const profile = await this.hostsService.requireApprovedHostProfile(principal.id);
    return this.hostExperiences.restore(profile.id, principal.id, id);
  }

  /** Soft delete — the row survives so booking history keeps its context. */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    const profile = await this.hostsService.requireApprovedHostProfile(principal.id);
    await this.hostExperiences.remove(profile.id, principal.id, id);
  }
}
