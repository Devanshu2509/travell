import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import type { BookingRow } from '../bookings/booking.schema';
import { BookingsService } from '../bookings/bookings.service';
import { PAYMENT_REFERENCE_SEQUENCE, formatPaymentReference } from './payment-reference';
import { type PaymentResponse, toPaymentResponse } from './payment-response';
import { type PaymentEventType, canTransition, isOpen } from './payment-state';
import {
  type PaymentFailureReason,
  type PaymentRow,
  type PaymentStatus,
  paymentEvents,
  payments,
} from './payment.schema';
import { PAYMENT_PROVIDER } from './provider/payment-provider';
import type { SimulatedPaymentProvider } from './provider/simulated-payment.provider';

/** Statuses that mean "this attempt still owns the payment window". */
const OPEN_STATUSES: PaymentStatus[] = ['PENDING', 'PROCESSING'];

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * The Payments domain.
 *
 * Payments operate *on* bookings: this service reads a booking to learn what is
 * owed and asks the Bookings domain to move its own state when money settles.
 * The dependency runs one way — Bookings never imports Payments and holds no
 * payment logic — so a real gateway can replace the simulated provider without
 * the booking lifecycle changing at all.
 *
 * The provider here is `SIMULATED`: `complete` and `fail` stand in for the
 * callbacks a real processor would deliver. Everything around them — the window,
 * the state machine, the audit trail, the double-charge guard — is production
 * behaviour and will not change when a gateway is wired in.
 */
@Injectable()
export class PaymentsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(PAYMENT_PROVIDER) private readonly provider: SimulatedPaymentProvider,
    private readonly bookingsService: BookingsService,
  ) {}

  /** The current payment for a booking, if one has been created. */
  async getForBooking(travellerId: string, bookingId: string): Promise<PaymentResponse | null> {
    await this.bookingsService.getRowForTraveller(bookingId, travellerId);
    const payment = await this.latestForBooking(bookingId);
    if (!payment) {
      return null;
    }
    const settled = await this.expireIfLapsed(payment);
    return toPaymentResponse(settled, await this.loadEvents(settled.id));
  }

  /**
   * Open a payment for an accepted booking.
   *
   * Idempotent while an attempt is still live: calling it again returns the
   * existing payment rather than creating a second one, so a double-tap or a
   * retried request can never produce two charges.
   */
  async create(travellerId: string, bookingId: string): Promise<PaymentResponse> {
    const booking = await this.bookingsService.requirePayable(bookingId, travellerId);

    const existing = await this.latestForBooking(bookingId);
    if (existing) {
      const settled = await this.expireIfLapsed(existing);
      if (settled.status === 'SUCCEEDED') {
        throw new ConflictException({
          code: 'PAYMENT_ALREADY_COMPLETED',
          message: 'This booking has already been paid for.',
        });
      }
      if (isOpen(settled.status)) {
        return toPaymentResponse(settled, await this.loadEvents(settled.id));
      }
      // A previous attempt failed or lapsed — a new attempt starts a new row.
    }

    const { amount, currency } = this.requireQuote(booking);
    const expiresAt = this.paymentDeadline(booking);
    if (expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException({
        code: 'PAYMENT_WINDOW_CLOSED',
        message: 'The payment window for this booking has closed.',
      });
    }

    const reference = await this.nextReference();
    const payment = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(payments)
        .values({
          reference,
          bookingId,
          travellerId,
          amount,
          currency,
          status: 'PENDING',
          provider: this.provider.name,
          expiresAt,
        })
        .returning();
      await this.recordEvent(tx, row!, 'PAYMENT_CREATED', null, 'PENDING', travellerId);
      return row!;
    });

    return toPaymentResponse(payment, await this.loadEvents(payment.id));
  }

  /**
   * Settle a payment successfully: PENDING/PROCESSING → SUCCEEDED, and the
   * booking becomes CONFIRMED. Stands in for a provider's success callback.
   */
  async complete(travellerId: string, bookingId: string): Promise<PaymentResponse> {
    const payment = await this.requireOpenPayment(travellerId, bookingId);

    // The booking moves through PAYMENT_PROCESSING so the intermediate state is
    // observable, exactly as it will be when a real provider is asynchronous.
    if (payment.status === 'PENDING') {
      await this.bookingsService.markPaymentProcessing(bookingId, travellerId);
      await this.transitionPayment(payment, 'PROCESSING', {}, 'PAYMENT_STARTED', travellerId);
    }

    const current = await this.requireById(payment.id);

    // The provider decides the outcome; this service only records it. When a real
    // gateway replaces the simulator, only the adapter changes.
    const result = await this.provider.authorize({
      paymentId: current.id,
      reference: current.reference,
      amount: current.amount,
      currency: current.currency,
      method: 'SIMULATED',
    });
    if (result.outcome === 'FAILED') {
      return this.settleFailure(
        current,
        bookingId,
        travellerId,
        result.reason,
        result.providerMessage,
      );
    }

    const settled = await this.transitionPayment(
      current,
      'SUCCEEDED',
      {
        paidAt: Date.now(),
        method: result.method,
        providerReference: result.providerReference,
        receiptUrl: result.receiptUrl,
      },
      'PAYMENT_COMPLETED',
      travellerId,
    );

    await this.bookingsService.appendTimelineEvent(bookingId, {
      type: 'PAYMENT_SETTLED',
      actorType: 'TRAVELLER',
      actorId: travellerId,
      message: 'Payment received.',
      metadata: { paymentReference: settled.reference },
    });
    await this.bookingsService.confirmAfterPayment(bookingId, travellerId);
    return toPaymentResponse(settled, await this.loadEvents(settled.id));
  }

  /**
   * Settle a payment as failed. The booking returns to ACCEPTED so the traveller
   * can retry while the window is still open.
   */
  async fail(
    travellerId: string,
    bookingId: string,
    reason: PaymentFailureReason = 'UNKNOWN',
  ): Promise<PaymentResponse> {
    const payment = await this.requireOpenPayment(travellerId, bookingId);

    if (payment.status === 'PENDING') {
      await this.bookingsService.markPaymentProcessing(bookingId, travellerId);
      await this.transitionPayment(payment, 'PROCESSING', {}, 'PAYMENT_STARTED', travellerId);
    }

    const current = await this.requireById(payment.id);
    const result = await this.provider.authorize(
      {
        paymentId: current.id,
        reference: current.reference,
        amount: current.amount,
        currency: current.currency,
        method: 'SIMULATED',
      },
      { outcome: 'FAILED', reason },
    );

    return this.settleFailure(
      current,
      bookingId,
      travellerId,
      result.outcome === 'FAILED' ? result.reason : 'UNKNOWN',
      result.outcome === 'FAILED' ? result.providerMessage : null,
    );
  }

  /** Record a decline and hand the booking back so the traveller can retry. */
  private async settleFailure(
    payment: PaymentRow,
    bookingId: string,
    travellerId: string,
    reason: PaymentFailureReason,
    providerMessage: string | null,
  ): Promise<PaymentResponse> {
    const settled = await this.transitionPayment(
      payment,
      'FAILED',
      { failureReason: reason, providerMessage },
      'PAYMENT_FAILED',
      travellerId,
    );
    await this.bookingsService.revertToAcceptedAfterFailure(bookingId, travellerId);
    return toPaymentResponse(settled, await this.loadEvents(settled.id));
  }

  // ---------------- internals ----------------

  private async requireOpenPayment(travellerId: string, bookingId: string): Promise<PaymentRow> {
    await this.bookingsService.getRowForTraveller(bookingId, travellerId);
    const payment = await this.latestForBooking(bookingId);
    if (!payment) {
      throw new NotFoundException({
        code: 'PAYMENT_NOT_FOUND',
        message: 'No payment has been started for this booking.',
      });
    }

    const settled = await this.expireIfLapsed(payment);
    if (settled.status === 'SUCCEEDED') {
      throw new ConflictException({
        code: 'PAYMENT_ALREADY_COMPLETED',
        message: 'This booking has already been paid for.',
      });
    }
    if (!isOpen(settled.status)) {
      throw new BadRequestException({
        code: 'PAYMENT_NOT_OPEN',
        message: `This payment is ${settled.status} and can no longer be settled.`,
      });
    }
    return settled;
  }

  /**
   * Lazy expiry: an attempt past its deadline is settled as EXPIRED on the next
   * read or write, and the booking's calendar hold is released. There is no
   * scheduler yet, so evaluating on access keeps the two consistent without one.
   */
  private async expireIfLapsed(payment: PaymentRow): Promise<PaymentRow> {
    if (!isOpen(payment.status) || payment.expiresAt.getTime() > Date.now()) {
      return payment;
    }
    const expired = await this.transitionPayment(
      payment,
      'EXPIRED',
      { failureReason: 'PAYMENT_TIMEOUT', providerMessage: 'The payment window closed.' },
      'PAYMENT_EXPIRED',
      null,
    );
    await this.bookingsService.expirePayment(payment.bookingId);
    return expired;
  }

  /** Compare-and-set transition plus its audit event, in one transaction. */
  private async transitionPayment(
    payment: PaymentRow,
    to: PaymentStatus,
    changes: Partial<PaymentRow>,
    eventType: PaymentEventType,
    actorId: string | null,
  ): Promise<PaymentRow> {
    if (!canTransition(payment.status, to)) {
      throw new BadRequestException({
        code: 'PAYMENT_INVALID_TRANSITION',
        message: `A payment cannot go from ${payment.status} to ${to}.`,
      });
    }

    return this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(payments)
        .set({ status: to, version: payment.version + 1, ...changes })
        .where(
          and(
            eq(payments.id, payment.id),
            eq(payments.status, payment.status),
            eq(payments.version, payment.version),
          ),
        )
        .returning();

      if (!updated) {
        throw new ConflictException({
          code: 'PAYMENT_STATE_CONFLICT',
          message: 'This payment was updated by someone else. Reload and try again.',
        });
      }
      await this.recordEvent(tx, updated, eventType, payment.status, to, actorId);
      return updated;
    });
  }

  private async recordEvent(
    tx: Transaction,
    payment: PaymentRow,
    type: PaymentEventType,
    fromStatus: PaymentStatus | null,
    toStatus: PaymentStatus,
    actorId: string | null,
  ): Promise<void> {
    await tx.insert(paymentEvents).values({
      paymentId: payment.id,
      bookingId: payment.bookingId,
      type,
      actorType: actorId ? 'TRAVELLER' : 'SYSTEM',
      actorId,
      fromStatus,
      toStatus,
      message: payment.providerMessage ?? payment.failureReason ?? null,
    });
  }

  /**
   * Next value from the Postgres sequence backing payment references. Using the
   * database means two concurrent payments can never take the same number.
   */
  private async nextReference(): Promise<string> {
    const result = await this.db.execute<{ nextval: string }>(
      sql.raw(`SELECT nextval('${PAYMENT_REFERENCE_SEQUENCE}')`),
    );
    const rows = result as unknown as { nextval: string }[];
    return formatPaymentReference(Number(rows[0]!.nextval));
  }

  /** The most recent attempt for a booking; a settled one wins over an older open row. */
  private async latestForBooking(bookingId: string): Promise<PaymentRow | null> {
    const [succeeded] = await this.db
      .select()
      .from(payments)
      .where(and(eq(payments.bookingId, bookingId), eq(payments.status, 'SUCCEEDED')))
      .limit(1);
    if (succeeded) {
      return succeeded;
    }

    const [open] = await this.db
      .select()
      .from(payments)
      .where(and(eq(payments.bookingId, bookingId), inArray(payments.status, OPEN_STATUSES)))
      .orderBy(desc(payments.createdAt))
      .limit(1);
    if (open) {
      return open;
    }

    const [latest] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.bookingId, bookingId))
      .orderBy(desc(payments.createdAt))
      .limit(1);
    return latest ?? null;
  }

  private async requireById(paymentId: string): Promise<PaymentRow> {
    const [row] = await this.db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
    if (!row) {
      throw new NotFoundException({ code: 'PAYMENT_NOT_FOUND', message: 'Payment not found.' });
    }
    return row;
  }

  private async loadEvents(paymentId: string) {
    return this.db
      .select()
      .from(paymentEvents)
      .where(eq(paymentEvents.paymentId, paymentId))
      .orderBy(asc(paymentEvents.createdAt));
  }

  /** The amount owed, snapshotted on the booking when it was requested. */
  private requireQuote(booking: BookingRow): { amount: number; currency: string } {
    if (booking.quotedAmount === null || booking.quotedCurrency === null) {
      throw new BadRequestException({
        code: 'BOOKING_NOT_PRICED',
        message: 'This booking has no price, so it cannot be paid for.',
      });
    }
    return { amount: booking.quotedAmount, currency: booking.quotedCurrency };
  }

  /** The booking's payment deadline, set when the host accepted. */
  private paymentDeadline(booking: BookingRow): Date {
    if (!booking.paymentDueAt) {
      throw new BadRequestException({
        code: 'PAYMENT_WINDOW_MISSING',
        message: 'This booking has no payment window.',
      });
    }
    return booking.paymentDueAt;
  }
}
