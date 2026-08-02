import { Module } from '@nestjs/common';

import { BookingsModule } from '../bookings/bookings.module';
import { HostsModule } from '../hosts/hosts.module';
import { OtpVerificationProvider } from './provider/otp-verification.provider';
import { VERIFICATION_PROVIDER } from './provider/verification-provider';
import { SessionVerificationController } from './session-verification.controller';
import { SessionVerificationService } from './session-verification.service';

/**
 * Session Verification domain — proof that a host and traveller actually met.
 *
 * Owns `session_verifications` and nothing else owns it: Bookings never
 * generates codes, it only exposes the transitions this domain drives. Imports
 * Bookings (state + ownership) and Hosts (resolve the host's user), and
 * announces what happened via domain events so Conversation and future
 * consumers react without either side depending on the other.
 *
 * The active method is bound to `VERIFICATION_PROVIDER`. OTP is today's
 * implementation; QR, NFC or BLE would be a new provider and a new binding,
 * with no change to this domain's lifecycle or API.
 */
@Module({
  imports: [BookingsModule, HostsModule],
  controllers: [SessionVerificationController],
  providers: [
    SessionVerificationService,
    OtpVerificationProvider,
    { provide: VERIFICATION_PROVIDER, useExisting: OtpVerificationProvider },
  ],
  exports: [SessionVerificationService],
})
export class SessionVerificationModule {}
