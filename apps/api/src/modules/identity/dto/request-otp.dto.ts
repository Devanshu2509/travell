import { IsIn, IsNotEmpty, IsString } from 'class-validator';

import { OTP_CHANNELS, type OtpChannel } from '../otp/otp-sender';

export class RequestOtpDto {
  @IsIn([...OTP_CHANNELS])
  channel!: OtpChannel;

  /** Phone (E.164) or email, depending on channel; format checked server-side. */
  @IsString()
  @IsNotEmpty()
  identifier!: string;
}
