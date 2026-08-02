import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

import { AdminListQueryDto, toStringArray } from './list-query.dto';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Statuses an operator can filter by. DRAFT is excluded — see the service. */
export const APPLICATION_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'CHANGES_REQUESTED',
  'APPROVED',
  'REJECTED',
] as const;

/** `YYYY-MM-DD`, matching the date inputs the panel renders. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export class HostApplicationQueryDto extends AdminListQueryDto {
  @IsOptional()
  @Transform(toStringArray)
  @IsIn([...APPLICATION_STATUSES], { each: true })
  status?: string[];

  /** An admin id, or `unassigned` for the untriaged queue. */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  assignedTo?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Transform(({ value }) => (ISO_DATE.test(String(value)) ? value : undefined))
  submittedFrom?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Transform(({ value }) => (ISO_DATE.test(String(value)) ? value : undefined))
  submittedTo?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Transform(({ value }) => (ISO_DATE.test(String(value)) ? value : undefined))
  updatedFrom?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Transform(({ value }) => (ISO_DATE.test(String(value)) ? value : undefined))
  updatedTo?: string;
}

/**
 * Approval note is optional; rejection and change requests are not.
 *
 * These mirror the domain DTOs exactly rather than relaxing them — the reason an
 * operator types is shown to the applicant and lands in the audit trail, so
 * "rejected, no reason given" is not an outcome the API should allow.
 */
export class AdminApproveDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class AdminRejectDto {
  @Transform(trim)
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  reason!: string;
}

export class AdminRequestChangesDto {
  @Transform(trim)
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  comment!: string;
}

/** Bulk assign targets one reviewer; omitting it assigns to the caller. */
export class BulkAssignDto {
  @IsOptional()
  @IsUUID()
  reviewerId?: string;
}
