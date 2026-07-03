import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { AuthService } from './auth.service';
import { LogoutDto } from './dto/logout.dto';
import { PasswordLoginDto } from './dto/password-login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { OTP_TTL_SECONDS } from './otp/otp.constants';

/**
 * Authentication endpoints for the OTP-based onboarding flow.
 */
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /** Send an OTP to a phone or email. */
  @Post('otp/request')
  @HttpCode(HttpStatus.OK)
  async requestOtp(@Body() dto: RequestOtpDto) {
    await this.authService.requestOtp(dto.channel, dto.identifier);
    return { message: 'Verification code sent.', expiresInSeconds: OTP_TTL_SECONDS };
  }

  /** Verify an OTP; creates the account on first use and returns tokens. */
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() dto: VerifyOtpDto) {
    const result = await this.authService.verifyOtp(dto.channel, dto.identifier, dto.code);
    return {
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
      expiresInSeconds: result.tokens.expiresInSeconds,
      isNewUser: result.isNewUser,
      user: { id: result.userId, onboardingState: result.onboardingState },
    };
  }

  /**
   * Authenticate an existing email account with a password. Returns the same
   * token/user envelope as OTP verification (`isNewUser` is always false).
   */
  @Post('password/login')
  @HttpCode(HttpStatus.OK)
  async passwordLogin(@Body() dto: PasswordLoginDto) {
    const result = await this.authService.loginWithPassword(dto.email, dto.password);
    return {
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
      expiresInSeconds: result.tokens.expiresInSeconds,
      isNewUser: result.isNewUser,
      user: { id: result.userId, onboardingState: result.onboardingState },
    };
  }

  /** Exchange a refresh token for a new token pair (rotates the refresh token). */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() dto: RefreshTokenDto) {
    const tokens = await this.authService.refresh(dto.refreshToken);
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresInSeconds: tokens.expiresInSeconds,
    };
  }

  /** Revoke the given refresh token for the authenticated user. */
  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@CurrentUser() principal: AuthenticatedUser, @Body() dto: LogoutDto) {
    await this.authService.logout(principal.id, dto.refreshToken);
    return { message: 'Logged out.' };
  }
}
