import { Module } from '@nestjs/common';

import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MockOtpSender } from './otp/mock-otp-sender';
import { OTP_SENDER } from './otp/otp-sender';
import { OtpService } from './otp/otp.service';
import { TokenService } from './tokens/token.service';

/**
 * Identity domain. Owns OTP verification and refresh-token sessions, and issues
 * JWT access tokens. Depends on the Users domain to look up / create accounts.
 */
@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    OtpService,
    TokenService,
    { provide: OTP_SENDER, useClass: MockOtpSender },
  ],
})
export class IdentityModule {}
