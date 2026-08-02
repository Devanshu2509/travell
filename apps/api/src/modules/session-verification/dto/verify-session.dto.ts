import { Transform } from 'class-transformer';
import { IsString, Matches } from 'class-validator';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** The code the host reads back from the traveller. */
export class VerifySessionDto {
  @Transform(trimString)
  @IsString()
  @Matches(/^\d{6}$/, { message: 'code must be a 6-digit number' })
  code!: string;
}
