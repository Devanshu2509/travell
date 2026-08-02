import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { REPLY_MAX_LENGTH, REVIEW_TEXT_MAX_LENGTH } from '../review-rules';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** A traveller's review of the host on a completed booking. */
export class CreateReviewDto {
  @IsUUID()
  bookingId!: string;

  @IsInt()
  @Min(1)
  @Max(5)
  overallRating!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  communicationRating?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  friendlinessRating?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  knowledgeRating?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  punctualityRating?: number;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(REVIEW_TEXT_MAX_LENGTH)
  reviewText?: string;

  @IsOptional()
  @IsBoolean()
  wouldBookAgain?: boolean;
}

/** Revising a review inside the edit window. Every field is optional. */
export class UpdateReviewDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  overallRating?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  communicationRating?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  friendlinessRating?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  knowledgeRating?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  punctualityRating?: number;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(REVIEW_TEXT_MAX_LENGTH)
  reviewText?: string;

  @IsOptional()
  @IsBoolean()
  wouldBookAgain?: boolean;
}

/** The host's single public response. */
export class CreateReplyDto {
  @Transform(trimString)
  @IsString()
  @MaxLength(REPLY_MAX_LENGTH)
  reply!: string;
}
