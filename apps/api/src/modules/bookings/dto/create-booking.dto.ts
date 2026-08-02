import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsISO8601,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const cleanStringArray = ({ value }: { value: unknown }): unknown =>
  Array.isArray(value)
    ? value
        .map((item) => (typeof item === 'string' ? item.trim() : item))
        .filter((item) => typeof item !== 'string' || item.length > 0)
    : value;

export const DURATION_TYPES = ['HOURLY', 'HALF_DAY', 'FULL_DAY', 'CUSTOM', 'MULTI_DAY'] as const;
export const MEETING_PREFERENCES = [
  'HOST_SUGGESTS',
  'TRAVELLER_SUGGESTS',
  'SPECIFIC_PLACE',
] as const;

/** One requested interval. ISO-8601 instants — scheduling is absolute time. */
export class BookingSlotDto {
  @IsISO8601()
  startsAt!: string;

  @IsISO8601()
  endsAt!: string;
}

/**
 * A booking request. The host is the counterparty; `experienceId` is optional
 * context only. Free-form intent goes in `requestDetails`, which is validated
 * by the Zod schema in `booking-request.ts` (it must evolve without migrations).
 */
export class CreateBookingDto {
  @IsUUID()
  hostId!: string;

  @IsOptional()
  @IsUUID()
  experienceId?: string;

  @IsIn([...DURATION_TYPES])
  durationType!: (typeof DURATION_TYPES)[number];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => BookingSlotDto)
  slots!: BookingSlotDto[];

  /** IANA zone the traveller booked in, e.g. "Asia/Kolkata". */
  @Transform(trimString)
  @IsString()
  @MaxLength(64)
  timezone!: string;

  @IsInt()
  @Min(1)
  @Max(50)
  adults!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(50)
  children?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  infants?: number;

  @IsOptional()
  @Transform(cleanStringArray)
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  languages?: string[];

  @IsOptional()
  @Transform(cleanStringArray)
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  accessibilityNeeds?: string[];

  @IsIn([...MEETING_PREFERENCES])
  meetingPreference!: (typeof MEETING_PREFERENCES)[number];

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(300)
  meetingPointNote?: string;

  /** Free-form intent; shape validated by `bookingRequestDetailsSchema`. */
  @IsOptional()
  @IsObject()
  requestDetails?: Record<string, unknown>;
}
