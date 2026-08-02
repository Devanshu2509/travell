import { Transform, Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

import { AUDIT_SOURCES, type AuditSource } from '../audit/audit.service';

/** Accepts `?source=HOSTS&source=BOOKINGS` or `?source=HOSTS,BOOKINGS`. */
const toSourceArray = ({ value }: { value: unknown }): unknown => {
  if (value === undefined || value === null || value === '') return undefined;
  const raw = Array.isArray(value) ? value : String(value).split(',');
  return raw.map((entry) => String(entry).trim().toUpperCase()).filter(Boolean);
};

export class AuditQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize?: number;

  @IsOptional()
  @Transform(toSourceArray)
  @IsArray()
  @IsIn([...AUDIT_SOURCES], { each: true })
  source?: AuditSource[];

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  systemOnly?: boolean;
}
