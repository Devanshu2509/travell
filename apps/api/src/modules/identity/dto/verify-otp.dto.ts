import { IsIn, IsNotEmpty, IsString, Matches } from 'class-validator';

import { OTP_CHANNELS, type OtpChannel } from '../otp/otp-sender';

export class VerifyOtpDto {
  @IsIn([...OTP_CHANNELS])
  channel!: OtpChannel;

  @IsString()
  @IsNotEmpty()
  identifier!: string;

  @Matches(/^\d{6}$/, { message: 'code must be a 6-digit number' })
  code!: string;
}
