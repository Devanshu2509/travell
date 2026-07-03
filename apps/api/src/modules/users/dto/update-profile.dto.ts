import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  type ValidationOptions,
  registerDecorator,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Trim entries and drop empty strings from a string array. */
const cleanStringArray = ({ value }: { value: unknown }): unknown =>
  Array.isArray(value)
    ? value
        .map((item) => (typeof item === 'string' ? item.trim() : item))
        .filter((item) => typeof item !== 'string' || item.length > 0)
    : value;

/** Rejects an ISO date that is in the future (e.g. a date of birth). */
function IsNotFutureDate(options?: ValidationOptions) {
  return function (target: object, propertyName: string): void {
    registerDecorator({
      name: 'isNotFutureDate',
      target: target.constructor,
      propertyName,
      options,
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string') {
            return true; // type is validated by @IsDateString
          }
          const time = Date.parse(value);
          return Number.isNaN(time) || time <= Date.now();
        },
        defaultMessage(): string {
          return 'dateOfBirth cannot be in the future';
        },
      },
    });
  };
}

/**
 * Profile update payload. `fullName` is the only required field; everything else
 * is optional. Strings are trimmed; empty optional strings are handled by the
 * service (cleared to null). Used for both the onboarding "complete profile"
 * step and later profile editing.
 */
export class UpdateProfileDto {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  fullName!: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  bio?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  country?: string;

  /** ISO-8601 calendar date, e.g. "1995-04-23". */
  @IsOptional()
  @IsDateString()
  @IsNotFutureDate()
  dateOfBirth?: string;

  @IsOptional()
  @Transform(cleanStringArray)
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @ArrayUnique()
  languagesSpoken?: string[];

  @IsOptional()
  @Transform(trimString)
  @IsUrl()
  profilePictureUrl?: string;
}
