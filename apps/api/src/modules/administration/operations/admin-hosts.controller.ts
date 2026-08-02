import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import type { AuthenticatedAdmin } from '../../../common/auth/admin-jwt-payload';
import { AdminJwtAuthGuard } from '../../../common/auth/admin-jwt.guard';
import { CurrentAdmin } from '../../../common/auth/current-admin.decorator';
import { Roles } from '../../../common/auth/roles.decorator';
import { RolesGuard } from '../../../common/auth/roles.guard';
import { RawResponse } from '../../../common/decorators/raw-response.decorator';
import type { BulkOutcome } from './bulk';
import { AdminHostsService, type HostDetail, type HostListItem } from './admin-hosts.service';
import { AdminHostActionDto, AdminHostQueryDto } from './dto/host.dto';
import { BulkIdsDto } from './dto/list-query.dto';
import { DEFAULT_PAGE_SIZE, type ListQuery, type PagedResult } from './list-query';

/**
 * Who may look, and who may act.
 *
 * Support can read the hosts console — answering "is this host live?" is most of
 * what a support conversation needs — but taking a host off the marketplace is a
 * supply decision, so the write routes are narrower. A host reviewer already
 * decides who becomes a host; keeping them able to pause one is consistent.
 */
const READ_ROLES = ['SUPER_ADMIN', 'OPS', 'HOST_REVIEWER', 'SUPPORT'] as const;
const WRITE_ROLES = ['SUPER_ADMIN', 'OPS', 'HOST_REVIEWER'] as const;

/**
 * Host operations.
 *
 * Reads are composed by {@link AdminHostsService}; every write delegates to
 * `HostsService`'s `*AsAdmin` methods, which own the transition guards, the
 * completeness re-check and the audit event. This controller holds no lifecycle
 * logic — if the rules change, they change in the host domain and this surface
 * inherits it.
 */
@UseGuards(AdminJwtAuthGuard, RolesGuard)
@ApiTags('Admin · Hosts')
@ApiBearerAuth('admin')
@Controller('admin/hosts')
export class AdminHostsController {
  constructor(private readonly service: AdminHostsService) {}

  @Roles(...READ_ROLES)
  @Get()
  list(@Query() query: AdminHostQueryDto): Promise<PagedResult<HostListItem>> {
    return this.service.list(toListQuery(query), toFilters(query));
  }

  /**
   * The current view as a CSV download.
   *
   * Declared before `:id` so `export` is not parsed as a host id, and marked raw
   * so the global envelope interceptor does not wrap a file body.
   */
  @Roles(...READ_ROLES)
  @Get('export')
  @RawResponse()
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async exportCsv(
    @Query() query: AdminHostQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<string> {
    const { filename, content } = await this.service.exportCsv(
      toListQuery(query),
      toFilters(query),
    );
    response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return content;
  }

  @Roles(...READ_ROLES)
  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string): Promise<HostDetail> {
    return this.service.detail(id);
  }

  /*
   * Bulk routes are declared before the `:id` routes on purpose: Nest matches in
   * declaration order, so `POST bulk/pause` would otherwise bind to `:id/pause`
   * with id="bulk" and fail the UUID pipe with a confusing 400.
   */
  /* --------------------------------- bulk ---------------------------------- */

  @Roles(...WRITE_ROLES)
  @Post('bulk/pause')
  @HttpCode(HttpStatus.OK)
  bulkPause(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: BulkIdsDto,
  ): Promise<BulkOutcome> {
    return this.service.runBulk(dto.ids, (id) => this.service.pause(id, admin.id, dto.reason));
  }

  @Roles(...WRITE_ROLES)
  @Post('bulk/resume')
  @HttpCode(HttpStatus.OK)
  bulkResume(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: BulkIdsDto,
  ): Promise<BulkOutcome> {
    return this.service.runBulk(dto.ids, (id) => this.service.resume(id, admin.id, dto.reason));
  }

  @Roles(...WRITE_ROLES)
  @Post('bulk/unpublish')
  @HttpCode(HttpStatus.OK)
  bulkUnpublish(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: BulkIdsDto,
  ): Promise<BulkOutcome> {
    return this.service.runBulk(dto.ids, (id) => this.service.unpublish(id, admin.id, dto.reason));
  }

  /* -------------------------------- actions -------------------------------- */

  /*
   * Each action answers with the recomposed detail rather than the domain's
   * owner-shaped response: after pausing a host the operator's next question is
   * "what can I do now?", and `availableActions` on a fresh read is the answer.
   */

  @Roles(...WRITE_ROLES)
  @Post(':id/pause')
  @HttpCode(HttpStatus.OK)
  async pause(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminHostActionDto,
  ): Promise<HostDetail> {
    await this.service.pause(id, admin.id, dto.reason);
    return this.service.detail(id);
  }

  @Roles(...WRITE_ROLES)
  @Post(':id/resume')
  @HttpCode(HttpStatus.OK)
  async resume(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminHostActionDto,
  ): Promise<HostDetail> {
    await this.service.resume(id, admin.id, dto.reason);
    return this.service.detail(id);
  }

  @Roles(...WRITE_ROLES)
  @Post(':id/unpublish')
  @HttpCode(HttpStatus.OK)
  async unpublish(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminHostActionDto,
  ): Promise<HostDetail> {
    await this.service.unpublish(id, admin.id, dto.reason);
    return this.service.detail(id);
  }

  @Roles(...WRITE_ROLES)
  @Post(':id/republish')
  @HttpCode(HttpStatus.OK)
  async republish(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminHostActionDto,
  ): Promise<HostDetail> {
    await this.service.republish(id, admin.id, dto.reason);
    return this.service.detail(id);
  }
}

function toListQuery(query: AdminHostQueryDto): ListQuery {
  return {
    page: query.page ?? 1,
    pageSize: query.pageSize ?? DEFAULT_PAGE_SIZE,
    ...(query.search ? { search: query.search } : {}),
    ...(query.sortBy ? { sortBy: query.sortBy } : {}),
    ...(query.sortDir ? { sortDir: query.sortDir } : {}),
  };
}

function toFilters(query: AdminHostQueryDto) {
  return {
    ...(query.status ? { status: query.status } : {}),
    ...(query.verification ? { verification: query.verification } : {}),
    ...(query.specialty ? { specialty: query.specialty } : {}),
    ...(query.city ? { city: query.city } : {}),
    ...(query.country ? { country: query.country } : {}),
    ...(query.ratingMin !== undefined ? { ratingMin: query.ratingMin } : {}),
    ...(query.ratingMax !== undefined ? { ratingMax: query.ratingMax } : {}),
    ...(query.responseRateMin !== undefined ? { responseRateMin: query.responseRateMin } : {}),
    ...(query.responseRateMax !== undefined ? { responseRateMax: query.responseRateMax } : {}),
    ...(query.createdFrom ? { createdFrom: query.createdFrom } : {}),
    ...(query.createdTo ? { createdTo: query.createdTo } : {}),
    ...(query.discoverable !== undefined ? { discoverable: query.discoverable } : {}),
    ...(query.acceptingBookings !== undefined
      ? { acceptingBookings: query.acceptingBookings }
      : {}),
  };
}
