import { IsIn, IsOptional } from 'class-validator';

export const PAYMENT_FAILURE_REASONS = [
  'USER_CANCELLED',
  'PAYMENT_TIMEOUT',
  'GATEWAY_ERROR',
  'BANK_DECLINED',
  'INSUFFICIENT_FUNDS',
  'UNKNOWN',
] as const;

/**
 * Simulated failure. A real gateway supplies the reason in its callback; until
 * then the client names it so every failure path can be exercised end to end.
 */
export class FailPaymentDto {
  @IsOptional()
  @IsIn([...PAYMENT_FAILURE_REASONS])
  reason?: (typeof PAYMENT_FAILURE_REASONS)[number];
}
