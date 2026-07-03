import { Module } from '@nestjs/common';

import { UsersModule } from '../users/users.module';
import { AccountController } from './account/account.controller';
import { AccountService } from './account/account.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MockOtpSender } from './otp/mock-otp-sender';
import { OTP_SENDER } from './otp/otp-sender';
import { OtpService } from './otp/otp.service';
import { TokenService } from './tokens/token.service';

/**
 * Identity domain. Owns OTP verification, refresh-token sessions, JWT access
 * tokens, and account management (email/phone/password/deletion). Depends on
 * the Users domain to read / mutate the user record.
 */
@Module({
  imports: [UsersModule],
  controllers: [AuthController, AccountController],
  providers: [
    AuthService,
    AccountService,
    OtpService,
    TokenService,
    { provide: OTP_SENDER, useClass: MockOtpSender },
  ],
})
export class IdentityModule {}
