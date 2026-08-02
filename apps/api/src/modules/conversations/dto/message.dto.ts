import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { MESSAGE_MAX_LENGTH } from '../message-content';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * A text message. Trimmed before validation so whitespace alone is rejected
 * rather than stored; the service re-applies the same rule, which is the one
 * that counts.
 */
export class SendMessageDto {
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(MESSAGE_MAX_LENGTH)
  content!: string;
}

export class EditMessageDto {
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(MESSAGE_MAX_LENGTH)
  content!: string;
}

/** Cursor for older messages: the `createdAt` of the oldest row already held. */
export class ListMessagesQueryDto {
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? undefined : Number(value)))
  @IsInt()
  before?: number;
}
