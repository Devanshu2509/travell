import { IsIn, IsOptional } from 'class-validator';

/** Which end of the session to look at. Defaults to check-in. */
export class SessionPurposeQueryDto {
  @IsOptional()
  @IsIn(['START', 'END'])
  purpose?: 'START' | 'END';
}
