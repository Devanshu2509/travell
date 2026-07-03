import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * Sets or changes the account password. `currentPassword` is required (and
 * verified) only when the account already has a password.
 */
export class SetPasswordDto {
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword!: string;
}
