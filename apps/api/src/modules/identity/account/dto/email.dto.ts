import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class RequestEmailChangeDto {
  @IsString()
  @IsNotEmpty()
  email!: string;
}

export class VerifyEmailChangeDto {
  @IsString()
  @IsNotEmpty()
  email!: string;

  @Matches(/^\d{6}$/, { message: 'code must be a 6-digit number' })
  code!: string;
}
