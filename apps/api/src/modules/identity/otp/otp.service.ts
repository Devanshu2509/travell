import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, isNull } from 'drizzle-orm';

import { AppConfigService } from '../../../config/app-config.service';
import { DRIZZLE } from '../../../infrastructure/database/database.constants';
import type { Database } from '../../../infrastructure/database/drizzle.provider';
import { otpCodes } from '../identity.schema';
import {
  OTP_LENGTH,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_SECONDS,
} from './otp.constants';
import {
  generateOtpCode,
  hashOtpCode,
  verifyOtpCode,
} from '../../../common/crypto/secret-code.util';
import { OTP_SENDER, type OtpChannel, type OtpSender } from './otp-sender';

/**
 * Issues and verifies one-time passcodes. Enforces a resend cooldown, a single
 * active code per identifier, expiry, and an attempt cap.
 */
@Injectable()
export class OtpService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(OTP_SENDER) private readonly sender: OtpSender,
    private readonly config: AppConfigService,
  ) {}

  async request(channel: OtpChannel, identifier: string): Promise<void> {
    const now = Date.now();

    const [active] = await this.db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.identifier, identifier),
          eq(otpCodes.channel, channel),
          isNull(otpCodes.consumedAt),
        ),
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (
      active &&
      active.expiresAt > now &&
      now - active.createdAt < OTP_RESEND_COOLDOWN_SECONDS * 1000
    ) {
      throw new BadRequestException({
        code: 'OTP_THROTTLED',
        message: 'Please wait a moment before requesting another code.',
      });
    }

    // Invalidate any prior active codes so only the newest one is valid.
    await this.db
      .update(otpCodes)
      .set({ consumedAt: now })
      .where(
        and(
          eq(otpCodes.identifier, identifier),
          eq(otpCodes.channel, channel),
          isNull(otpCodes.consumedAt),
        ),
      );

    const code = generateOtpCode(OTP_LENGTH);
    await this.db.insert(otpCodes).values({
      channel,
      identifier,
      codeHash: hashOtpCode(code, this.config.otp.hashSecret),
      expiresAt: now + OTP_TTL_SECONDS * 1000,
    });

    await this.sender.send(channel, identifier, code);
  }

  /** Verify and consume the active code, or throw. */
  async verifyAndConsume(channel: OtpChannel, identifier: string, code: string): Promise<void> {
    const now = Date.now();

    const [otp] = await this.db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.identifier, identifier),
          eq(otpCodes.channel, channel),
          isNull(otpCodes.consumedAt),
        ),
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (!otp || otp.expiresAt < now) {
      throw new BadRequestException({
        code: 'OTP_INVALID',
        message: 'The code is invalid or has expired.',
      });
    }

    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      await this.db.update(otpCodes).set({ consumedAt: now }).where(eq(otpCodes.id, otp.id));
      throw new BadRequestException({
        code: 'OTP_MAX_ATTEMPTS',
        message: 'Too many attempts. Please request a new code.',
      });
    }

    if (!verifyOtpCode(code, otp.codeHash, this.config.otp.hashSecret)) {
      await this.db
        .update(otpCodes)
        .set({ attempts: otp.attempts + 1 })
        .where(eq(otpCodes.id, otp.id));
      throw new BadRequestException({
        code: 'OTP_INVALID',
        message: 'The code is invalid or has expired.',
      });
    }

    await this.db.update(otpCodes).set({ consumedAt: now }).where(eq(otpCodes.id, otp.id));
  }
}
