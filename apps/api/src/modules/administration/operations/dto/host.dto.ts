import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import { AdminListQueryDto, toStringArray } from './list-query.dto';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * `?discoverable=true` arrives as a string.
 *
 * Anything that is not a recognisable "yes" or "no" becomes `undefined` rather
 * than `false`: a mistyped filter must show every host, not silently hide the
 * discoverable ones and leave an operator wondering where they went.
 */
const toBoolean = ({ value }: { value: unknown }): unknown => {
  if (value === undefined || value === null || value === '') return undefined;
  const text = String(value).trim().toLowerCase();
  if (['true', '1', 'yes'].includes(text)) return true;
  if (['false', '0', 'no'].includes(text)) return false;
  return undefined;
};

/** Everything the hosts list accepts, beyond the shared paging contract. */
export class AdminHostQueryDto extends AdminListQueryDto {
  /** `PUBLISHED`, `PAUSED`, `DRAFT` — repeatable or comma-separated. */
  @IsOptional()
  @Transform(toStringArray)
  status?: string[];

  /** Whether the owning user is currently an approved host. */
  @IsOptional()
  @Transform(({ value }) => (value ? String(value).trim().toUpperCase() : undefined))
  @IsIn(['APPROVED', 'PENDING'])
  verification?: 'APPROVED' | 'PENDING';

  /** A category slug from the shared taxonomy, e.g. `food-and-drink`. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  specialty?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  city?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  country?: string;

  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @Max(5)
  ratingMin?: number;

  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @Max(5)
  ratingMax?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  responseRateMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  responseRateMax?: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  createdFrom?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  createdTo?: string;

  /** Visible to travellers right now. */
  @IsOptional()
  @Transform(toBoolean)
  discoverable?: boolean;

  /** Open to new booking requests right now. */
  @IsOptional()
  @Transform(toBoolean)
  acceptingBookings?: boolean;
}

/**
 * The note attached to a lifecycle action.
 *
 * Optional on every host action, unlike a rejected application: pausing a host
 * is often housekeeping ("duplicate profile, owner asked us to hide it") rather
 * than a judgement, and forcing a sentence out of an operator who has nothing to
 * say produces "n/a" in the audit trail, not accountability.
 */
export class AdminHostActionDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  reason?: string;
}
