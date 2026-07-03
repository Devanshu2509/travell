import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class RequestPhoneChangeDto {
  @IsString()
  @IsNotEmpty()
  phone!: string;
}

export class VerifyPhoneChangeDto {
  @IsString()
  @IsNotEmpty()
  phone!: string;

  @Matches(/^\d{6}$/, { message: 'code must be a 6-digit number' })
  code!: string;
}
