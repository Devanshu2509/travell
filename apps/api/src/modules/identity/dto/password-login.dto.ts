import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

/**
 * Password login is only offered for email accounts (phone always uses OTP).
 * No length/policy checks here — this authenticates an existing credential, so
 * we only require the fields to be present; verification decides the outcome.
 */
export class PasswordLoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}
