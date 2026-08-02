import { Module } from '@nestjs/common';

import { BookingsModule } from '../bookings/bookings.module';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PAYMENT_PROVIDER } from './provider/payment-provider';
import { SimulatedPaymentProvider } from './provider/simulated-payment.provider';

/**
 * Payments domain — money against a booking.
 *
 * Imports Bookings because a payment is always *for* a booking: it reads what is
 * owed and asks the booking to move its own state when money settles. The arrow
 * runs one way only — Bookings never imports Payments and contains no payment
 * logic — so swapping the simulated provider for a real gateway leaves the
 * booking lifecycle untouched.
 *
 * The active gateway is bound to the `PAYMENT_PROVIDER` token; adding Stripe or
 * Razorpay means a new adapter and a new binding here, nothing else.
 */
@Module({
  imports: [BookingsModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    SimulatedPaymentProvider,
    { provide: PAYMENT_PROVIDER, useExisting: SimulatedPaymentProvider },
  ],
  exports: [PaymentsService],
})
export class PaymentsModule {}
