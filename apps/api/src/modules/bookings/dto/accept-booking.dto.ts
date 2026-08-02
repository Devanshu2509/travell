import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * Host accepts a request. The optional note is practical guidance shown to the
 * traveller alongside the booking ("Meet me at Gate 2.", "Bring water.").
 */
export class AcceptBookingDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  note?: string;
}
