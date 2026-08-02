import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import type { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { FailPaymentDto } from './dto/fail-payment.dto';
import type { PaymentResponse } from './payment-response';
import { PaymentsService } from './payments.service';

/**
 * Payment endpoints, all scoped to the booking's traveller — nobody else can
 * see or move a payment. `complete` and `fail` stand in for the callbacks a real
 * processor would deliver; when a gateway is integrated they become a signed
 * webhook and these routes are retired, leaving the lifecycle unchanged.
 */
@UseGuards(JwtAuthGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  /** The current payment for a booking, or null if none has been started. */
  @Get(':bookingId')
  get(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<PaymentResponse | null> {
    return this.paymentsService.getForBooking(principal.id, bookingId);
  }

  /** Open the payment window for an accepted booking. Idempotent while open. */
  @Post(':bookingId/create')
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<PaymentResponse> {
    return this.paymentsService.create(principal.id, bookingId);
  }

  /** Settle successfully → booking becomes CONFIRMED. */
  @Post(':bookingId/complete')
  @HttpCode(HttpStatus.OK)
  complete(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
  ): Promise<PaymentResponse> {
    return this.paymentsService.complete(principal.id, bookingId);
  }

  /** Settle as failed → booking returns to ACCEPTED so the traveller can retry. */
  @Post(':bookingId/fail')
  @HttpCode(HttpStatus.OK)
  fail(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @Body() dto: FailPaymentDto,
  ): Promise<PaymentResponse> {
    return this.paymentsService.fail(principal.id, bookingId, dto.reason);
  }
}
