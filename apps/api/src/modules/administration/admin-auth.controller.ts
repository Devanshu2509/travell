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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthenticatedAdmin } from '../../common/auth/admin-jwt-payload';
import { AdminJwtAuthGuard } from '../../common/auth/admin-jwt.guard';
import { CurrentAdmin } from '../../common/auth/current-admin.decorator';
import { Roles } from '../../common/auth/roles.decorator';
import { RolesGuard } from '../../common/auth/roles.guard';
import { ADMIN_ROLES } from './admin.schema';
import { AdminService, type AdminProfileResponse } from './admin.service';
import {
  AdminLoginDto,
  AdminLogoutDto,
  AdminRefreshDto,
  ChangeAdminPasswordDto,
  UpdateAdminProfileDto,
} from './dto/admin-auth.dto';

/**
 * Administrator authentication and self-service profile.
 *
 * Login and refresh are unauthenticated by necessity; everything else sits
 * behind {@link AdminJwtAuthGuard} + {@link RolesGuard}. The authenticated
 * routes here accept every role — an operator of any kind may read their own
 * profile and change their own password — but they still say so explicitly,
 * because the guard denies anything that does not declare its roles.
 */
@ApiTags('Admin · Auth')
@ApiBearerAuth('admin')
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminService: AdminService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: AdminLoginDto) {
    const result = await this.adminService.login(dto.email, dto.password);
    return {
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
      expiresIn: result.tokens.expiresInSeconds,
      user: result.admin,
    };
  }

  /** Exchange a refresh token for a new pair (the old one is revoked). */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() dto: AdminRefreshDto) {
    const result = await this.adminService.refresh(dto.refreshToken);
    return {
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
      expiresIn: result.tokens.expiresInSeconds,
      user: result.admin,
    };
  }

  @UseGuards(AdminJwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@CurrentAdmin() principal: AuthenticatedAdmin, @Body() dto: AdminLogoutDto) {
    await this.adminService.logout(principal.id, dto.refreshToken);
    return { message: 'Logged out.' };
  }

  @UseGuards(AdminJwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @Get('me')
  me(@CurrentAdmin() principal: AuthenticatedAdmin): Promise<AdminProfileResponse> {
    return this.adminService.requireAdmin(principal.id);
  }

  /** Update your own name. Email and role are deliberately not accepted. */
  @UseGuards(AdminJwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @Patch('me')
  updateProfile(
    @CurrentAdmin() principal: AuthenticatedAdmin,
    @Body() dto: UpdateAdminProfileDto,
  ): Promise<AdminProfileResponse> {
    return this.adminService.updateName(principal.id, dto);
  }

  /** Change your own password; every other session is revoked. */
  @UseGuards(AdminJwtAuthGuard, RolesGuard)
  @Roles(...ADMIN_ROLES)
  @Post('me/password')
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentAdmin() principal: AuthenticatedAdmin,
    @Body() dto: ChangeAdminPasswordDto,
  ) {
    await this.adminService.changePassword(principal.id, dto);
    return { message: 'Password updated. Sign in again on your other devices.' };
  }
}
