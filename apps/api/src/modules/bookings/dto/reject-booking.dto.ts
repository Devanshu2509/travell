import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export const REJECT_REASON_CODES = [
  'HOST_UNAVAILABLE',
  'OUTSIDE_SERVICE_AREA',
  'NOT_A_GOOD_MATCH',
  'PERSONAL_EMERGENCY',
  'OTHER',
] as const;

/**
 * Host declines a request.
 *
 * The code is required and drives analytics (why is supply failing?); the note
 * is optional free text. The traveller is shown both.
 */
export class RejectBookingDto {
  @IsIn([...REJECT_REASON_CODES])
  reasonCode!: (typeof REJECT_REASON_CODES)[number];

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  reasonNote?: string;
}
