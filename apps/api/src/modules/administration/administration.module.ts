import { Module } from '@nestjs/common';

import { HostingModule } from '../hosting/hosting.module';
import { HostsModule } from '../hosts/hosts.module';
import { AdminAuthController } from './admin-auth.controller';
import { AdminDashboardService } from './admin-dashboard.service';
import { AdminTokenService } from './admin-token.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AuditService } from './audit/audit.service';
import { AdminHostApplicationsController } from './operations/admin-host-applications.controller';
import { AdminHostApplicationsService } from './operations/admin-host-applications.service';
import { AdminHostsController } from './operations/admin-hosts.controller';
import { AdminHostsService } from './operations/admin-hosts.service';

/**
 * Administration domain.
 *
 * Owns platform operators: their accounts, their sessions, and the operational
 * screens they work from.
 *
 * Reads go straight to the domains' tables through Drizzle — the dashboard and
 * audit trail compose rather than call. Writes are the opposite: every state
 * change delegates to the owning domain's service, so administration adds
 * surface area without ever holding a second copy of a business rule.
 */
@Module({
  // HostingModule for its HostApplicationService and HostsModule for its
  // HostsService: operations delegates every review decision and every host
  // lifecycle change to them rather than reimplementing one.
  imports: [HostingModule, HostsModule],
  controllers: [
    AdminAuthController,
    AdminController,
    AdminHostApplicationsController,
    AdminHostsController,
  ],
  providers: [
    AdminService,
    AdminTokenService,
    AdminDashboardService,
    AuditService,
    AdminHostApplicationsService,
    AdminHostsService,
  ],
  exports: [AdminService],
})
export class AdministrationModule {}
