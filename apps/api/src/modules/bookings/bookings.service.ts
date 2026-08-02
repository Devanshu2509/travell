import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';

import { EventEmitter2 } from '@nestjs/event-emitter';

import { BOOKING_CONFIRMED, type BookingConfirmedEvent } from '../../common/events/domain-events';
import { ReferenceService } from '../../common/reference/reference.service';
import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import { ExperiencesService } from '../experiences/experiences.service';
import { HostsService } from '../hosts/hosts.service';
import { UsersService } from '../users/users.service';
import { REQUEST_SCHEMA_VERSION, validateRequestDetails } from './booking-request';
import {
  type BookingCounterparty,
  type BookingDetailResponse,
  type BookingSummaryResponse,
  toBookingDetailResponse,
  toBookingSummaryResponse,
} from './booking-response';
import { reviewDeadline } from '../trust/review-rules';
import { slotEnvelope, validateSlots } from './booking-slots';
import { type BookingEventType, canTransition, isPayable } from './booking-state';
import {
  type BookingRow,
  type BookingStatus,
  bookingEvents,
  bookingSlots,
  bookings,
} from './booking.schema';
import type { CreateBookingDto } from './dto/create-booking.dto';

/** How long a host has to answer a request before it can no longer be actioned. */
const DECISION_WINDOW_HOURS = 48;

/**
 * How long the traveller has to pay once accepted. An acceptance reserves the
 * host's calendar, so the hold must be bounded — a short window keeps a slot
 * from being silently frozen by someone who never pays.
 */
const PAYMENT_WINDOW_MINUTES = 30;

/** Postgres error code raised by the booking_slots overlap exclusion constraint. */
const PG_EXCLUSION_VIOLATION = '23P01';

/** The transaction handle Drizzle hands to `db.transaction`. */
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * The Booking aggregate. Every write is a guarded state transition, never a
 * field update: transitions are compare-and-set against the expected status and
 * version (design doc §15.2), so two concurrent actors can never both win.
 *
 * Phase 1 covers request → accept/reject. Payment, chat, session verification
 * and cancellation are later phases; their states exist in the enum but no
 * transition here can reach them.
 */
@Injectable()
export class BookingsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly hostsService: HostsService,
    private readonly usersService: UsersService,
    private readonly experiencesService: ExperiencesService,
    private readonly references: ReferenceService,
    private readonly events: EventEmitter2,
  ) {}

  // ---------------- Traveller ----------------

  /** Submit a booking request to a host. Creates the booking in PENDING. */
  async create(travellerId: string, dto: CreateBookingDto): Promise<BookingDetailResponse> {
    const hostProfile = await this.hostsService.findPublishedById(dto.hostId);
    if (!hostProfile) {
      throw new NotFoundException({
        code: 'HOST_NOT_FOUND',
        message: 'This host is not available for booking.',
      });
    }

    // Host-first invariant: you cannot book yourself.
    if (hostProfile.userId === travellerId) {
      throw new BadRequestException({
        code: 'CANNOT_BOOK_SELF',
        message: 'You cannot book yourself.',
      });
    }

    if (dto.experienceId) {
      const belongs = await this.experiencesService.isPublishedExampleOfHost(
        dto.experienceId,
        hostProfile.id,
      );
      if (!belongs) {
        throw new BadRequestException({
          code: 'EXPERIENCE_NOT_OF_HOST',
          message: 'That experience does not belong to this host.',
        });
      }
    }

    const parsedSlots = dto.slots.map((slot) => ({
      startsAt: new Date(slot.startsAt),
      endsAt: new Date(slot.endsAt),
    }));
    const slotIssues = validateSlots(parsedSlots);
    if (slotIssues.length > 0) {
      throw new BadRequestException({
        code: 'INVALID_SLOTS',
        message: 'The requested times are not valid.',
        details: slotIssues,
      });
    }

    const details = validateRequestDetails(dto.requestDetails);
    if (!details.success) {
      throw new BadRequestException({
        code: 'INVALID_REQUEST_DETAILS',
        message: 'Some of the request information is invalid.',
        details: details.issues,
      });
    }

    const children = dto.children ?? 0;
    const infants = dto.infants ?? 0;
    const envelope = slotEnvelope(parsedSlots);
    const decisionDueAt = this.decisionDeadline(envelope.startsAt);

    const orderedSlots = [...parsedSlots].sort(
      (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
    );

    const reference = await this.references.next('BKG');

    // The booking, its slots and its first event are written atomically: a
    // booking without slots, or without its audit trail, is not a valid state.
    const booking = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(bookings)
        .values({
          reference,
          travellerId,
          hostId: hostProfile.id,
          experienceId: dto.experienceId ?? null,
          status: 'PENDING',
          durationType: dto.durationType,
          startsAt: envelope.startsAt,
          endsAt: envelope.endsAt,
          timezone: dto.timezone,
          groupSize: dto.adults + children + infants,
          adults: dto.adults,
          children,
          infants,
          languages: dto.languages ?? [],
          accessibilityNeeds: dto.accessibilityNeeds ?? [],
          meetingPreference: dto.meetingPreference,
          meetingPointNote: dto.meetingPointNote ?? null,
          requestDetails: details.data,
          requestSchemaVersion: REQUEST_SCHEMA_VERSION,
          // Snapshot the host's rate now, so a later change never re-prices
          // an existing request.
          quotedAmount: hostProfile.fromPriceAmount,
          quotedCurrency: hostProfile.fromPriceCurrency,
          decisionDueAt,
        })
        .returning();

      await tx.insert(bookingSlots).values(
        orderedSlots.map((slot, index) => ({
          bookingId: row!.id,
          hostId: hostProfile.id,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          sequence: index,
        })),
      );

      await tx.insert(bookingEvents).values({
        bookingId: row!.id,
        type: 'REQUESTED',
        actorType: 'TRAVELLER',
        actorId: travellerId,
        fromStatus: null,
        toStatus: 'PENDING',
      });

      return row!;
    });

    return this.detail(booking);
  }

  /** The signed-in traveller's own bookings, newest request first. */
  async listForTraveller(travellerId: string): Promise<BookingSummaryResponse[]> {
    const rows = await this.db
      .select()
      .from(bookings)
      .where(and(eq(bookings.travellerId, travellerId), isNull(bookings.deletedAt)))
      .orderBy(desc(bookings.createdAt));
    return this.summaries(rows);
  }

  // ---------------- Host ----------------

  /** Requests addressed to the signed-in host, newest first. */
  async listForHost(userId: string): Promise<BookingSummaryResponse[]> {
    const hostProfileId = await this.requireHostProfileId(userId);
    const rows = await this.db
      .select()
      .from(bookings)
      .where(and(eq(bookings.hostId, hostProfileId), isNull(bookings.deletedAt)))
      .orderBy(desc(bookings.createdAt));
    return this.summaries(rows);
  }

  /**
   * Host accepts: PENDING → ACCEPTED.
   *
   * Acceptance is what reserves the host's calendar, so the status change and
   * the slot-blocking flags are written in one transaction: if the exclusion
   * constraint rejects an overlap, the acceptance rolls back with it.
   */
  async accept(userId: string, bookingId: string, note?: string): Promise<BookingDetailResponse> {
    const booking = await this.requireHostAction(userId, bookingId, 'ACCEPTED');
    const paymentDueAt = this.paymentDeadline(booking.startsAt);

    try {
      const updated = await this.db.transaction(async (tx) => {
        const row = await this.transition(tx, booking, 'ACCEPTED', {
          acceptedAt: Date.now(),
          hostAcceptanceNote: note ?? null,
          paymentDueAt,
        });
        await tx
          .update(bookingSlots)
          .set({ blocking: true })
          .where(eq(bookingSlots.bookingId, booking.id));
        await tx.insert(bookingEvents).values([
          {
            bookingId: booking.id,
            type: 'ACCEPTED',
            actorType: 'HOST',
            actorId: userId,
            fromStatus: booking.status,
            toStatus: 'ACCEPTED',
            message: note ?? null,
          },
          // Acceptance is what makes payment due; recording it as its own event
          // gives the future notification worker a single thing to subscribe to.
          {
            bookingId: booking.id,
            type: 'PAYMENT_REQUIRED',
            actorType: 'SYSTEM',
            actorId: null,
            fromStatus: 'ACCEPTED',
            toStatus: 'ACCEPTED',
            message: `Payment due by ${paymentDueAt.toISOString()}`,
          },
        ]);
        return row;
      });
      return this.detail(updated);
    } catch (error) {
      // The database refused overlapping slots for this host (design §15.1).
      if (this.isExclusionViolation(error)) {
        throw new ConflictException({
          code: 'BOOKING_SLOT_UNAVAILABLE',
          message: 'You already have an accepted booking that overlaps these times.',
        });
      }
      throw error;
    }
  }

  /**
   * Host rejects: PENDING → REJECTED. The structured code drives analytics; the
   * optional note is the human detail. The traveller sees both.
   */
  async reject(
    userId: string,
    bookingId: string,
    reasonCode: NonNullable<BookingRow['rejectReasonCode']>,
    reasonNote?: string,
  ): Promise<BookingDetailResponse> {
    const booking = await this.requireHostAction(userId, bookingId, 'REJECTED');

    const updated = await this.db.transaction(async (tx) => {
      const row = await this.transition(tx, booking, 'REJECTED', {
        rejectedAt: Date.now(),
        rejectReasonCode: reasonCode,
        rejectReasonNote: reasonNote ?? null,
      });
      await tx.insert(bookingEvents).values({
        bookingId: booking.id,
        type: 'REJECTED',
        actorType: 'HOST',
        actorId: userId,
        fromStatus: booking.status,
        toStatus: 'REJECTED',
        message: reasonNote ?? reasonCode,
      });
      return row;
    });
    return this.detail(updated);
  }

  // ---------------- Payment-driven transitions ----------------
  //
  // Called by the Payments domain. The booking aggregate owns its own state
  // changes; Payments decides *when* they happen but never writes booking rows,
  // and Bookings knows nothing about providers, amounts or payment records.

  /** ACCEPTED → PAYMENT_PROCESSING when the traveller starts paying. */
  async markPaymentProcessing(bookingId: string, travellerId: string): Promise<void> {
    const booking = await this.requirePayable(bookingId, travellerId);
    await this.applyTransition(booking, 'PAYMENT_PROCESSING', {}, 'PAYMENT_STARTED', travellerId);
  }

  /**
   * PAYMENT_PROCESSING → CONFIRMED on successful payment.
   *
   * Publishes `booking.confirmed` once the transition has committed. Whoever
   * reacts — the Conversation domain today, notifications tomorrow — is unknown
   * to this method by design; a booking must never depend on its consumers.
   */
  async confirmAfterPayment(bookingId: string, travellerId: string): Promise<void> {
    const booking = await this.requireById(bookingId);
    this.assertTraveller(booking, travellerId);
    const confirmedAt = Date.now();
    await this.applyTransition(
      booking,
      'CONFIRMED',
      { confirmedAt },
      'PAYMENT_COMPLETED',
      travellerId,
    );

    const hostProfile = await this.hostsService.findProfileById(booking.hostId);
    if (hostProfile) {
      const event: BookingConfirmedEvent = {
        bookingId: booking.id,
        hostProfileId: booking.hostId,
        hostUserId: hostProfile.userId,
        travellerId: booking.travellerId,
        reference: booking.reference,
        confirmedAt,
      };
      await this.events.emitAsync(BOOKING_CONFIRMED, event);
    }
  }

  /** PAYMENT_PROCESSING → ACCEPTED so the traveller can retry inside the window. */
  async revertToAcceptedAfterFailure(bookingId: string, travellerId: string): Promise<void> {
    const booking = await this.requireById(bookingId);
    this.assertTraveller(booking, travellerId);
    await this.applyTransition(booking, 'ACCEPTED', {}, 'PAYMENT_FAILED', travellerId);
  }

  /** ACCEPTED / PAYMENT_PROCESSING → PAYMENT_EXPIRED, releasing the calendar hold. */
  async expirePayment(bookingId: string): Promise<void> {
    const booking = await this.requireById(bookingId);
    if (!canTransition(booking.status, 'PAYMENT_EXPIRED')) {
      return; // Already resolved — nothing to expire.
    }
    await this.db.transaction(async (tx) => {
      await this.transition(tx, booking, 'PAYMENT_EXPIRED', {});
      // The hold is released so the slot becomes bookable again.
      await tx
        .update(bookingSlots)
        .set({ blocking: false })
        .where(eq(bookingSlots.bookingId, booking.id));
      await tx.insert(bookingEvents).values({
        bookingId: booking.id,
        type: 'PAYMENT_EXPIRED',
        actorType: 'SYSTEM',
        actorId: null,
        fromStatus: booking.status,
        toStatus: 'PAYMENT_EXPIRED',
      });
    });
  }

  /** The booking a payment may be created for, with ownership + state checked. */
  async requirePayable(bookingId: string, travellerId: string): Promise<BookingRow> {
    const booking = await this.requireById(bookingId);
    this.assertTraveller(booking, travellerId);
    if (!isPayable(booking.status)) {
      throw new BadRequestException({
        code: 'BOOKING_NOT_PAYABLE',
        message: `A booking cannot be paid for while it is ${booking.status}.`,
      });
    }
    return booking;
  }

  // ---------------- Session-driven transitions ----------------
  //
  // Called by the Session Verification domain. The booking owns its own state;
  // that domain decides *when* each move happens but never writes booking rows,
  // and Bookings knows nothing about codes, hashes or attempts.

  /** CONFIRMED → CHECK_IN_PENDING when the host opens check-in. */
  async beginCheckIn(bookingId: string): Promise<BookingRow> {
    const booking = await this.requireById(bookingId);
    await this.applyTransition(booking, 'CHECK_IN_PENDING', {}, 'CHECK_IN_STARTED', null);
    return this.requireById(bookingId);
  }

  /** CHECK_IN_PENDING → IN_PROGRESS once co-presence is proved. */
  async markSessionStarted(bookingId: string, startedAt: number): Promise<BookingRow> {
    const booking = await this.requireById(bookingId);
    await this.applyTransition(
      booking,
      'IN_PROGRESS',
      { actualStartedAt: startedAt },
      'SESSION_STARTED',
      null,
    );
    return this.requireById(bookingId);
  }

  /** IN_PROGRESS → CHECK_OUT_PENDING when the host opens check-out. */
  async beginCheckOut(bookingId: string): Promise<BookingRow> {
    const booking = await this.requireById(bookingId);
    await this.applyTransition(booking, 'CHECK_OUT_PENDING', {}, 'CHECK_OUT_STARTED', null);
    return this.requireById(bookingId);
  }

  /**
   * CHECK_OUT_PENDING → COMPLETED. The duration is derived here from the two
   * verified instants, so it can never be supplied by a client.
   */
  async markSessionCompleted(
    bookingId: string,
    completedAt: number,
  ): Promise<{ booking: BookingRow; durationMinutes: number }> {
    const booking = await this.requireById(bookingId);
    const startedAt = booking.actualStartedAt ?? completedAt;
    const minutes = Math.max(0, Math.round((completedAt - startedAt) / 60_000));

    await this.applyTransition(
      booking,
      'COMPLETED',
      { actualCompletedAt: completedAt, actualDurationMinutes: minutes },
      'SESSION_COMPLETED',
      null,
    );
    return { booking: await this.requireById(bookingId), durationMinutes: minutes };
  }

  /** The booking a host may run a session on, with ownership and state checked. */
  async requireHostSessionBooking(
    userId: string,
    bookingId: string,
    allowed: BookingStatus[],
  ): Promise<{ booking: BookingRow; hostUserId: string }> {
    const hostProfileId = await this.requireHostProfileId(userId);
    const booking = await this.requireById(bookingId);

    if (booking.hostId !== hostProfileId) {
      throw new ForbiddenException({
        code: 'BOOKING_FORBIDDEN',
        message: 'This booking does not belong to you.',
      });
    }
    if (!allowed.includes(booking.status)) {
      throw new BadRequestException({
        code: 'BOOKING_INVALID_STATE',
        message: `This action is not available while the booking is ${booking.status}.`,
      });
    }
    return { booking, hostUserId: userId };
  }

  /**
   * Minimal booking context for a participant (traveller or host) — used by the
   * Conversation domain to render its header. Read-only; returns null rather
   * than throwing so a missing booking never breaks an inbox listing.
   */
  async findContextForParticipant(
    bookingId: string,
    userId: string,
  ): Promise<{
    id: string;
    reference: string;
    status: string;
    startsAt: string;
    endsAt: string;
    quotedPrice: { amount: number; currency: string } | null;
    durationMinutes: number;
    completedAt: number | null;
    reviewSubmitted: boolean;
    reviewDeadline: number | null;
  } | null> {
    const [row] = await this.db
      .select()
      .from(bookings)
      .where(and(eq(bookings.id, bookingId), isNull(bookings.deletedAt)))
      .limit(1);
    if (!row) {
      return null;
    }

    const isTraveller = row.travellerId === userId;
    const hostProfile = isTraveller ? null : await this.hostsService.findProfileByUserId(userId);
    if (!isTraveller && hostProfile?.id !== row.hostId) {
      return null;
    }

    return {
      id: row.id,
      reference: row.reference,
      status: row.status,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      quotedPrice:
        row.quotedAmount !== null && row.quotedCurrency !== null
          ? { amount: row.quotedAmount, currency: row.quotedCurrency }
          : null,
      durationMinutes: Math.max(
        0,
        Math.round((row.endsAt.getTime() - row.startsAt.getTime()) / 60_000),
      ),
      completedAt: row.actualCompletedAt,
      reviewSubmitted: await this.hasTimelineEvent(row.id, 'REVIEW_SUBMITTED'),
      reviewDeadline: row.actualCompletedAt ? reviewDeadline(row.actualCompletedAt) : null,
    };
  }

  /** Whether a given event type has been recorded for this booking. */
  private async hasTimelineEvent(bookingId: string, type: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: bookingEvents.id })
      .from(bookingEvents)
      .where(and(eq(bookingEvents.bookingId, bookingId), eq(bookingEvents.type, type)))
      .limit(1);
    return row !== undefined;
  }

  /**
   * Append an entry to a booking's timeline on behalf of another domain.
   *
   * The booking is the one place a traveller can see everything that happened to
   * their trip, but Bookings must not read Payments, Conversations, Trust or
   * Session Verification. So those domains push a line here — including their own
   * reference in `metadata` — and the booking assembles the whole story from its
   * own table. The dependency arrow stays pointing inward.
   */
  async appendTimelineEvent(
    bookingId: string,
    entry: {
      type: string;
      actorType: 'TRAVELLER' | 'HOST' | 'SYSTEM' | 'ADMIN';
      actorId?: string | null;
      message?: string | null;
      metadata?: Record<string, unknown> | null;
    },
  ): Promise<void> {
    await this.db.insert(bookingEvents).values({
      bookingId,
      type: entry.type,
      actorType: entry.actorType,
      actorId: entry.actorId ?? null,
      message: entry.message ?? null,
      metadata: entry.metadata ?? null,
    });
  }

  /** Raw booking row by id, or null. Used by domains that react to booking events. */
  async findRowById(bookingId: string): Promise<BookingRow | null> {
    const [row] = await this.db
      .select()
      .from(bookings)
      .where(and(eq(bookings.id, bookingId), isNull(bookings.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  /** Read a booking for the Payments domain, ownership enforced. */
  async getRowForTraveller(bookingId: string, travellerId: string): Promise<BookingRow> {
    const booking = await this.requireById(bookingId);
    this.assertTraveller(booking, travellerId);
    return booking;
  }

  private assertTraveller(booking: BookingRow, travellerId: string): void {
    if (booking.travellerId !== travellerId) {
      throw new ForbiddenException({
        code: 'BOOKING_FORBIDDEN',
        message: 'You do not have access to this booking.',
      });
    }
  }

  /** Guard + transition + event, in one transaction. */
  private async applyTransition(
    booking: BookingRow,
    to: BookingStatus,
    changes: Partial<BookingRow>,
    eventType: BookingEventType,
    actorId: string | null,
  ): Promise<void> {
    if (!canTransition(booking.status, to)) {
      throw new BadRequestException({
        code: 'BOOKING_INVALID_TRANSITION',
        message: `A booking cannot go from ${booking.status} to ${to}.`,
      });
    }
    await this.db.transaction(async (tx) => {
      await this.transition(tx, booking, to, changes);
      await tx.insert(bookingEvents).values({
        bookingId: booking.id,
        type: eventType,
        actorType: actorId ? 'TRAVELLER' : 'SYSTEM',
        actorId,
        fromStatus: booking.status,
        toStatus: to,
      });
    });
  }

  // ---------------- Shared ----------------

  /** One booking. Visible only to its traveller or its host. */
  async getById(userId: string, bookingId: string): Promise<BookingDetailResponse> {
    const booking = await this.requireById(bookingId);
    await this.requireParticipant(userId, booking);
    return this.detail(booking);
  }

  // ---------------- internals ----------------

  /**
   * Compare-and-set transition. The UPDATE only matches while the booking is
   * still in the status we validated against, so a concurrent accept/reject
   * loses cleanly instead of overwriting the winner.
   */
  private async transition(
    tx: Transaction,
    booking: BookingRow,
    to: BookingStatus,
    changes: Partial<BookingRow>,
  ): Promise<BookingRow> {
    const [updated] = await tx
      .update(bookings)
      .set({ status: to, version: booking.version + 1, ...changes })
      .where(
        and(
          eq(bookings.id, booking.id),
          eq(bookings.status, booking.status),
          eq(bookings.version, booking.version),
        ),
      )
      .returning();

    if (!updated) {
      throw new ConflictException({
        code: 'BOOKING_STATE_CONFLICT',
        message: 'This booking was updated by someone else. Reload and try again.',
      });
    }
    return updated;
  }

  /** Loads the booking and checks the host may still take `intended` on it. */
  private async requireHostAction(
    userId: string,
    bookingId: string,
    intended: BookingStatus,
  ): Promise<BookingRow> {
    const hostProfileId = await this.requireHostProfileId(userId);
    const booking = await this.requireById(bookingId);

    if (booking.hostId !== hostProfileId) {
      throw new ForbiddenException({
        code: 'BOOKING_FORBIDDEN',
        message: 'This booking does not belong to you.',
      });
    }
    if (!canTransition(booking.status, intended)) {
      throw new BadRequestException({
        code: 'BOOKING_INVALID_TRANSITION',
        message: `A booking cannot go from ${booking.status} to ${intended}.`,
      });
    }
    // Lazy expiry: the deadline is enforced on read rather than by a sweeper in
    // this phase (design §15.5), so a stale request cannot be actioned late.
    if (booking.decisionDueAt.getTime() < Date.now()) {
      throw new BadRequestException({
        code: 'BOOKING_DECISION_WINDOW_CLOSED',
        message: 'The response window for this request has closed.',
      });
    }
    return booking;
  }

  private async requireById(bookingId: string): Promise<BookingRow> {
    const [row] = await this.db
      .select()
      .from(bookings)
      .where(and(eq(bookings.id, bookingId), isNull(bookings.deletedAt)))
      .limit(1);
    if (!row) {
      throw new NotFoundException({ code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' });
    }
    return row;
  }

  /** Only the traveller who requested it, or the host it was sent to, may read it. */
  private async requireParticipant(userId: string, booking: BookingRow): Promise<void> {
    if (booking.travellerId === userId) {
      return;
    }
    const hostProfile = await this.hostsService.findProfileByUserId(userId);
    if (hostProfile && hostProfile.id === booking.hostId) {
      return;
    }
    throw new ForbiddenException({
      code: 'BOOKING_FORBIDDEN',
      message: 'You do not have access to this booking.',
    });
  }

  private async requireHostProfileId(userId: string): Promise<string> {
    const profile = await this.hostsService.findProfileByUserId(userId);
    if (!profile) {
      throw new ForbiddenException({
        code: 'NOT_A_HOST',
        message: 'You do not have a host profile.',
      });
    }
    return profile.id;
  }

  private async detail(booking: BookingRow): Promise<BookingDetailResponse> {
    const [slots, events, parties] = await Promise.all([
      this.db
        .select()
        .from(bookingSlots)
        .where(eq(bookingSlots.bookingId, booking.id))
        .orderBy(asc(bookingSlots.sequence)),
      this.db
        .select()
        .from(bookingEvents)
        .where(eq(bookingEvents.bookingId, booking.id))
        .orderBy(asc(bookingEvents.createdAt)),
      this.parties([booking]),
    ]);

    const { hosts, travellers } = parties;
    return toBookingDetailResponse(
      booking,
      hosts.get(booking.hostId)!,
      travellers.get(booking.travellerId)!,
      slots,
      events,
    );
  }

  private async summaries(rows: BookingRow[]): Promise<BookingSummaryResponse[]> {
    if (rows.length === 0) {
      return [];
    }
    const { hosts, travellers } = await this.parties(rows);
    return rows.map((row) =>
      toBookingSummaryResponse(row, hosts.get(row.hostId)!, travellers.get(row.travellerId)!),
    );
  }

  /** Resolves both counterparties for a set of bookings in two queries (no N+1). */
  private async parties(rows: BookingRow[]): Promise<{
    hosts: Map<string, BookingCounterparty>;
    travellers: Map<string, BookingCounterparty>;
  }> {
    const hostIds = [...new Set(rows.map((row) => row.hostId))];
    const travellerIds = [...new Set(rows.map((row) => row.travellerId))];

    const [hostProfiles, travellerRows] = await Promise.all([
      this.hostsService.findSummariesByIds(hostIds),
      this.usersService.findManyByIds(travellerIds),
    ]);

    const hosts = new Map<string, BookingCounterparty>();
    for (const [id, profile] of hostProfiles) {
      hosts.set(id, { id, name: profile.displayName, avatarUrl: profile.avatarUrl });
    }
    const travellers = new Map<string, BookingCounterparty>();
    for (const [id, user] of travellerRows) {
      travellers.set(id, { id, name: user.fullName, avatarUrl: user.profilePictureUrl });
    }
    return { hosts, travellers };
  }

  /**
   * The host's response deadline: the standard window, but never later than the
   * booking itself starts — answering after the trip has begun is meaningless.
   */
  private decisionDeadline(startsAt: Date): Date {
    const standard = Date.now() + DECISION_WINDOW_HOURS * 60 * 60 * 1000;
    return new Date(Math.min(standard, startsAt.getTime()));
  }

  /** Payment deadline: the standard window, never past the booking's own start. */
  private paymentDeadline(startsAt: Date): Date {
    const standard = Date.now() + PAYMENT_WINDOW_MINUTES * 60 * 1000;
    return new Date(Math.min(standard, startsAt.getTime()));
  }

  private isExclusionViolation(error: unknown): boolean {
    return this.hasPgCode(error, PG_EXCLUSION_VIOLATION);
  }

  private hasPgCode(error: unknown, code: string): boolean {
    return (
      typeof error === 'object' && error !== null && (error as { code?: string }).code === code
    );
  }
}
