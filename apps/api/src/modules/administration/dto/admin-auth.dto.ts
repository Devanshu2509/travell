import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

const trimLower = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * Administrator sign-in. No password policy here — this authenticates an
 * existing credential, so the fields only need to be present; verification
 * decides the outcome.
 */
export class AdminLoginDto {
  @Transform(trimLower)
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}

export class AdminRefreshDto {
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

export class AdminLogoutDto {
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

/** Name only. Email and role are not self-editable. */
export class UpdateAdminProfileDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  firstName!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  lastName!: string;
}

export class ChangeAdminPasswordDto {
  @IsString()
  @IsNotEmpty()
  currentPassword!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword!: string;
}
