import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';

import { type OtpChannel, type OtpSender } from './otp-sender';

/**
 * Development OTP sender. Logs the code instead of delivering it. Replace by
 * binding a real provider to the OTP_SENDER token — no other code changes.
 */
@Injectable()
export class MockOtpSender implements OtpSender {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(MockOtpSender.name);
  }

  send(channel: OtpChannel, identifier: string, code: string): Promise<void> {
    this.logger.info(
      { channel, identifier, code },
      'Mock OTP dispatch (code shown for local dev only)',
    );
    return Promise.resolve();
  }
}
