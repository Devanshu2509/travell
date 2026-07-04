import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { ExperienceDetailResponse } from './experience-response';
import { ExperiencesService } from './experiences.service';

/**
 * Read-only experience endpoints. `:id` is validated as a UUID before it reaches
 * the service. Only PUBLISHED experiences are returned (drafts stay hidden).
 */
@UseGuards(JwtAuthGuard)
@Controller('experiences')
export class ExperiencesController {
  constructor(private readonly experiencesService: ExperiencesService) {}

  @Get(':id')
  getById(@Param('id', ParseUUIDPipe) id: string): Promise<ExperienceDetailResponse> {
    return this.experiencesService.getExperienceById(id);
  }
}
