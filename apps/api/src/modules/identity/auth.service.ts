import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';

import type { OnboardingState } from '../users/onboarding';
import { UsersService } from '../users/users.service';
import { verifyPassword } from './account/password.util';
import { isValidContact, normalizeContact } from './contact';
import { OtpService } from './otp/otp.service';
import type { OtpChannel } from './otp/otp-sender';
import { type AuthTokens, TokenService } from './tokens/token.service';

export interface AuthResult {
  tokens: AuthTokens;
  userId: string;
  onboardingState: OnboardingState;
  isNewUser: boolean;
}

/**
 * Orchestrates the authentication use-cases. Holds no persistence or business
 * rules itself — it coordinates OTP verification, user lookup/creation, and
 * token issuance.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly otpService: OtpService,
    private readonly tokenService: TokenService,
    private readonly usersService: UsersService,
  ) {}

  async requestOtp(channel: OtpChannel, rawIdentifier: string): Promise<void> {
    const identifier = this.normalizeOrThrow(channel, rawIdentifier);
    await this.otpService.request(channel, identifier);
  }

  async verifyOtp(channel: OtpChannel, rawIdentifier: string, code: string): Promise<AuthResult> {
    const identifier = this.normalizeOrThrow(channel, rawIdentifier);
    await this.otpService.verifyAndConsume(channel, identifier, code);

    const existing = await this.usersService.findByContact(channel, identifier);
    const user =
      existing ?? (await this.usersService.createWithVerifiedContact(channel, identifier));

    const tokens = await this.tokenService.issue(user.id);
    return {
      tokens,
      userId: user.id,
      onboardingState: user.onboardingState,
      isNewUser: existing === null,
    };
  }

  /**
   * Authenticate an existing email account with a password. Offered only for
   * the email channel (phone always uses OTP). Missing user, no password set,
   * and wrong password all return the same INVALID_CREDENTIALS error so the
   * endpoint can't be used to probe which emails exist or have a password.
   */
  async loginWithPassword(rawEmail: string, password: string): Promise<AuthResult> {
    const identifier = this.normalizeOrThrow('EMAIL', rawEmail);
    const user = await this.usersService.findByContact('EMAIL', identifier);

    if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Incorrect email or password.',
      });
    }

    const tokens = await this.tokenService.issue(user.id);
    return {
      tokens,
      userId: user.id,
      onboardingState: user.onboardingState,
      isNewUser: false,
    };
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    return this.tokenService.rotate(refreshToken);
  }

  async logout(userId: string, refreshToken: string): Promise<void> {
    await this.tokenService.revoke(userId, refreshToken);
  }

  private normalizeOrThrow(channel: OtpChannel, rawIdentifier: string): string {
    const identifier = normalizeContact(channel, rawIdentifier);
    if (!isValidContact(channel, identifier)) {
      throw new BadRequestException({
        code: 'VAL_001',
        message:
          channel === 'EMAIL'
            ? 'A valid email address is required.'
            : 'A valid phone number in E.164 format is required (e.g. +14155550123).',
      });
    }
    return identifier;
  }
}
