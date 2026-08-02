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
import {
  AdminHostApplicationsService,
  type BulkOutcome,
  type HostApplicationDetail,
  type HostApplicationListItem,
} from './admin-host-applications.service';
import { BulkIdsDto } from './dto/list-query.dto';
import {
  AdminApproveDto,
  AdminRejectDto,
  AdminRequestChangesDto,
  BulkAssignDto,
  HostApplicationQueryDto,
} from './dto/host-application.dto';
import { DEFAULT_PAGE_SIZE, type ListQuery, type PagedResult } from './list-query';

/** The three roles that triage and decide host applications. */
const REVIEW_ROLES = ['SUPER_ADMIN', 'HOST_REVIEWER', 'OPS'] as const;

/**
 * Host application operations.
 *
 * Reads are composed here; every write delegates to
 * {@link HostApplicationService}'s `*ByAdmin` methods, which own the state
 * guards, the transaction and the audit event. This controller contains no
 * review logic of its own — if a decision rule ever changes, it changes in the
 * domain and this surface inherits it.
 *
 * All routes carry the same three roles. Support, finance, moderation and
 * analyst roles get a 403 from {@link RolesGuard}: reading an application means
 * reading identity documents, which is not general operator data.
 */
@UseGuards(AdminJwtAuthGuard, RolesGuard)
@ApiTags('Admin · Host Applications')
@ApiBearerAuth('admin')
@Controller('admin/host-applications')
export class AdminHostApplicationsController {
  constructor(private readonly service: AdminHostApplicationsService) {}

  @Roles(...REVIEW_ROLES)
  @Get()
  list(@Query() query: HostApplicationQueryDto): Promise<PagedResult<HostApplicationListItem>> {
    return this.service.list(toListQuery(query), toFilters(query));
  }

  /**
   * The current view as a CSV download.
   *
   * Declared before `:id` so `export` is not parsed as an application id, and
   * marked raw so the global envelope interceptor does not wrap a file body.
   */
  @Roles(...REVIEW_ROLES)
  @Get('export')
  @RawResponse()
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async exportCsv(
    @Query() query: HostApplicationQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<string> {
    const { filename, content } = await this.service.exportCsv(
      toListQuery(query),
      toFilters(query),
    );
    response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return content;
  }

  @Roles(...REVIEW_ROLES)
  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string): Promise<HostApplicationDetail> {
    return this.service.detail(id);
  }

  /*
   * Bulk routes are declared before the `:id` routes on purpose: Nest matches in
   * declaration order, so `POST bulk/approve` would otherwise bind to
   * `:id/approve` with id="bulk" and fail the UUID pipe.
   */
  /* --------------------------------- bulk ---------------------------------- */

  @Roles(...REVIEW_ROLES)
  @Post('bulk/assign')
  @HttpCode(HttpStatus.OK)
  bulkAssign(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: BulkIdsDto & BulkAssignDto,
  ): Promise<BulkOutcome> {
    const reviewerId = dto.reviewerId ?? admin.id;
    return this.service.runBulk(dto.ids, (id) => this.service.assign(reviewerId, id));
  }

  @Roles(...REVIEW_ROLES)
  @Post('bulk/approve')
  @HttpCode(HttpStatus.OK)
  bulkApprove(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: BulkIdsDto,
  ): Promise<BulkOutcome> {
    return this.service.runBulk(dto.ids, (id) => this.service.approve(admin.id, id, dto.reason));
  }

  @Roles(...REVIEW_ROLES)
  @Post('bulk/reject')
  @HttpCode(HttpStatus.OK)
  bulkReject(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: BulkIdsDto,
  ): Promise<BulkOutcome> {
    // The reason is mandatory here for the same purpose it is on the single
    // route: every rejected applicant is told why.
    return this.service.runBulk(dto.ids, (id) =>
      this.service.reject(admin.id, id, requireReason(dto.reason)),
    );
  }

  @Roles(...REVIEW_ROLES)
  @Post('bulk/request-changes')
  @HttpCode(HttpStatus.OK)
  bulkRequestChanges(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: BulkIdsDto,
  ): Promise<BulkOutcome> {
    return this.service.runBulk(dto.ids, (id) =>
      this.service.requestChanges(admin.id, id, requireReason(dto.reason)),
    );
  }

  /* -------------------------------- actions -------------------------------- */

  @Roles(...REVIEW_ROLES)
  @Post(':id/assign')
  @HttpCode(HttpStatus.OK)
  assign(@CurrentAdmin() admin: AuthenticatedAdmin, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.assign(admin.id, id);
  }

  @Roles(...REVIEW_ROLES)
  @Post(':id/start-review')
  @HttpCode(HttpStatus.OK)
  startReview(@CurrentAdmin() admin: AuthenticatedAdmin, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.startReview(admin.id, id);
  }

  @Roles(...REVIEW_ROLES)
  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  approve(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminApproveDto,
  ) {
    return this.service.approve(admin.id, id, dto.note);
  }

  @Roles(...REVIEW_ROLES)
  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  reject(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminRejectDto,
  ) {
    return this.service.reject(admin.id, id, dto.reason);
  }

  @Roles(...REVIEW_ROLES)
  @Post(':id/request-changes')
  @HttpCode(HttpStatus.OK)
  requestChanges(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminRequestChangesDto,
  ) {
    return this.service.requestChanges(admin.id, id, dto.comment);
  }
}

function toListQuery(query: HostApplicationQueryDto): ListQuery {
  return {
    page: query.page ?? 1,
    pageSize: query.pageSize ?? DEFAULT_PAGE_SIZE,
    ...(query.search ? { search: query.search } : {}),
    ...(query.sortBy ? { sortBy: query.sortBy } : {}),
    ...(query.sortDir ? { sortDir: query.sortDir } : {}),
  };
}

function toFilters(query: HostApplicationQueryDto) {
  return {
    ...(query.status ? { status: query.status } : {}),
    ...(query.assignedTo ? { assignedTo: query.assignedTo } : {}),
    ...(query.submittedFrom ? { submittedFrom: query.submittedFrom } : {}),
    ...(query.submittedTo ? { submittedTo: query.submittedTo } : {}),
    ...(query.updatedFrom ? { updatedFrom: query.updatedFrom } : {}),
    ...(query.updatedTo ? { updatedTo: query.updatedTo } : {}),
  };
}

/**
 * `BulkIdsDto.reason` is optional because assign and approve do not need one.
 * Reject and request-changes do, and the domain would reject an empty string
 * anyway — this turns that into a clear message before 100 records are attempted.
 */
function requireReason(reason: string | undefined): string {
  const trimmed = reason?.trim() ?? '';
  if (trimmed.length < 5) {
    throw new Error('A reason of at least 5 characters is required for this bulk action.');
  }
  return trimmed;
}
