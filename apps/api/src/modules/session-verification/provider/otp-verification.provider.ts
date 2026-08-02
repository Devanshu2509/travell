import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';

import { generateOtpCode } from '../../../common/crypto/secret-code.util';
import type { VerificationMethod } from '../session-verification.schema';
import type {
  IssueChallengeInput,
  IssuedChallenge,
  VerificationProvider,
} from './verification-provider';

/** Digits in a code — long enough to resist guessing inside a short window. */
const CODE_LENGTH = 6;

/**
 * Verification by spoken one-time code — today's method.
 *
 * The traveller receives the code and reads it aloud; the host types it back.
 * Delivery is logged in development, mirroring `MockOtpSender`; binding a real
 * SMS or push provider replaces this class and nothing else.
 */
@Injectable()
export class OtpVerificationProvider implements VerificationProvider {
  readonly method: VerificationMethod = 'OTP';

  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(OtpVerificationProvider.name);
  }

  issue(): IssuedChallenge {
    return { method: this.method, secret: generateOtpCode(CODE_LENGTH) };
  }

  deliver(input: IssueChallengeInput, challenge: IssuedChallenge): Promise<void> {
    this.logger.info(
      {
        travellerId: input.travellerId,
        bookingReference: input.bookingReference,
        sessionReference: input.sessionReference,
        purpose: input.purpose,
        method: challenge.method,
        code: challenge.secret,
        expiresAt: input.expiresAt.toISOString(),
      },
      'Mock session code dispatch (code shown for local dev only)',
    );
    return Promise.resolve();
  }
}
