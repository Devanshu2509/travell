import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

/** Basic profile submitted during onboarding (Full Name, DOB, Languages, optional picture). */
export class CompleteProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  fullName!: string;

  /** ISO-8601 calendar date, e.g. "1995-04-23". */
  @IsDateString()
  dateOfBirth!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  languagesSpoken!: string[];

  @IsOptional()
  @IsUrl()
  profilePictureUrl?: string;
}
