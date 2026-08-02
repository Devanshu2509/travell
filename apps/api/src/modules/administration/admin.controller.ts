import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { AdminJwtAuthGuard } from '../../common/auth/admin-jwt.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { RolesGuard } from '../../common/auth/roles.guard';
import { AdminDashboardService, type AdminDashboardResponse } from './admin-dashboard.service';
import { AuditService, type AuditPage } from './audit/audit.service';
import { AuditQueryDto } from './dto/audit-query.dto';

const DEFAULT_PAGE_SIZE = 50;

/**
 * Read-only operator surfaces: the dashboard, the audit timeline, and the
 * developer event feed.
 *
 * Every route declares its roles. The dashboard and audit trail are open to the
 * operational roles because they are how those roles find their work; the raw
 * event feed is not, because payloads carry unredacted domain detail that only
 * someone debugging the platform needs to see.
 */
@UseGuards(AdminJwtAuthGuard, RolesGuard)
@ApiTags('Admin · Operations')
@ApiBearerAuth('admin')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly dashboard: AdminDashboardService,
    private readonly audit: AuditService,
  ) {}

  @Roles('SUPER_ADMIN', 'OPS', 'HOST_REVIEWER', 'SUPPORT', 'FINANCE', 'ANALYST')
  @Get('dashboard')
  overview(): Promise<AdminDashboardResponse> {
    return this.dashboard.overview();
  }

  @Roles(
    'SUPER_ADMIN',
    'OPS',
    'HOST_REVIEWER',
    'SUPPORT',
    'FINANCE',
    'CONTENT_MODERATOR',
    'ANALYST',
  )
  @Get('audit')
  auditTrail(@Query() query: AuditQueryDto): Promise<AuditPage> {
    return this.audit.list({
      page: query.page ?? 1,
      pageSize: query.pageSize ?? DEFAULT_PAGE_SIZE,
      ...(query.source ? { sources: query.source } : {}),
      ...(query.search ? { search: query.search } : {}),
      ...(query.systemOnly ? { systemOnly: query.systemOnly } : {}),
    });
  }

  /** The same events, unsummarised, for debugging. Super admins only. */
  @Roles('SUPER_ADMIN')
  @Get('events')
  systemEvents(@Query() query: AuditQueryDto): Promise<AuditPage> {
    return this.audit.list({
      page: query.page ?? 1,
      pageSize: query.pageSize ?? DEFAULT_PAGE_SIZE,
      ...(query.source ? { sources: query.source } : {}),
      ...(query.search ? { search: query.search } : {}),
      ...(query.systemOnly ? { systemOnly: query.systemOnly } : {}),
    });
  }
}
