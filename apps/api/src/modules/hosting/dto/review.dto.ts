import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/** Reviewer requests changes — the comment is shown to the applicant. */
export class RequestChangesDto {
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  comment!: string;
}

/** Reviewer rejects — the reason is shown to the applicant. */
export class RejectDto {
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  reason!: string;
}

/** Reviewer approves — optional note. */
export class ApproveDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
