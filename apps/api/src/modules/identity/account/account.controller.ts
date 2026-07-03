import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';

import { CurrentUser } from '../../../common/auth/current-user.decorator';
import type { AuthenticatedUser } from '../../../common/auth/jwt-payload';
import { JwtAuthGuard } from '../../../common/auth/jwt-auth.guard';
import { OTP_TTL_SECONDS } from '../otp/otp.constants';
import { type UserResponse, toUserResponse } from '../../users/user-response';
import { AccountService } from './account.service';
import { RequestEmailChangeDto, VerifyEmailChangeDto } from './dto/email.dto';
import { RequestPhoneChangeDto, VerifyPhoneChangeDto } from './dto/phone.dto';
import { SetPasswordDto } from './dto/set-password.dto';

/**
 * Account-management endpoints (Settings). All require a valid access token.
 * Grouped here in the Identity domain because they reuse OTP + password
 * (credential) infrastructure; record writes are delegated to UsersService.
 */
@UseGuards(JwtAuthGuard)
@Controller('users')
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  /** Send an OTP to a new email (for add or change). */
  @Post('me/email/change-request')
  @HttpCode(HttpStatus.OK)
  async requestEmailChange(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() dto: RequestEmailChangeDto,
  ) {
    await this.accountService.requestContactChange(principal.id, 'EMAIL', dto.email);
    return { message: 'Verification code sent.', expiresInSeconds: OTP_TTL_SECONDS };
  }

  /** Verify the OTP and set the new email. */
  @Post('me/email/verify')
  @HttpCode(HttpStatus.OK)
  async verifyEmailChange(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() dto: VerifyEmailChangeDto,
  ): Promise<UserResponse> {
    const user = await this.accountService.verifyContactChange(
      principal.id,
      'EMAIL',
      dto.email,
      dto.code,
    );
    return toUserResponse(user);
  }

  /** Send an OTP to a new phone number (for add or change). */
  @Post('me/phone/change-request')
  @HttpCode(HttpStatus.OK)
  async requestPhoneChange(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() dto: RequestPhoneChangeDto,
  ) {
    await this.accountService.requestContactChange(principal.id, 'PHONE', dto.phone);
    return { message: 'Verification code sent.', expiresInSeconds: OTP_TTL_SECONDS };
  }

  /** Verify the OTP and set the new phone number. */
  @Post('me/phone/verify')
  @HttpCode(HttpStatus.OK)
  async verifyPhoneChange(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() dto: VerifyPhoneChangeDto,
  ): Promise<UserResponse> {
    const user = await this.accountService.verifyContactChange(
      principal.id,
      'PHONE',
      dto.phone,
      dto.code,
    );
    return toUserResponse(user);
  }

  /** Set a password (first time) or change it (current password required). */
  @Post('me/password')
  @HttpCode(HttpStatus.OK)
  async setPassword(
    @CurrentUser() principal: AuthenticatedUser,
    @Body() dto: SetPasswordDto,
  ): Promise<UserResponse> {
    const user = await this.accountService.setPassword(
      principal.id,
      dto.currentPassword,
      dto.newPassword,
    );
    return toUserResponse(user);
  }

  /** Mark the account as pending deletion (not deleted immediately). */
  @Post('me/delete-request')
  @HttpCode(HttpStatus.OK)
  async requestDeletion(@CurrentUser() principal: AuthenticatedUser): Promise<UserResponse> {
    const user = await this.accountService.requestDeletion(principal.id);
    return toUserResponse(user);
  }
}
