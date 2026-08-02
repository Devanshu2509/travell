import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { and, desc, eq } from 'drizzle-orm';

import { hashOtpCode, verifyOtpCode } from '../../common/crypto/secret-code.util';
import {
  SESSION_COMPLETED,
  SESSION_STARTED,
  SESSION_VERIFICATION_EXPIRED,
  SESSION_VERIFICATION_FAILED,
  SESSION_VERIFICATION_ISSUED,
  type SessionCompletedEvent,
  type SessionStartedEvent,
  type SessionVerificationExpiredEvent,
  type SessionVerificationFailedEvent,
  type SessionVerificationIssuedEvent,
} from '../../common/events/domain-events';
import { AppConfigService } from '../../config/app-config.service';
import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import type { BookingRow, BookingStatus } from '../bookings/booking.schema';
import { BookingsService } from '../bookings/bookings.service';
import { HostsService } from '../hosts/hosts.service';
import { ReferenceService } from '../../common/reference/reference.service';
import { VERIFICATION_PROVIDER, type VerificationProvider } from './provider/verification-provider';
import {
  type SessionVerificationResponse,
  toSessionVerificationResponse,
} from './session-verification-response';
import {
  type SessionVerificationRow,
  type VerificationPurpose,
  type VerificationStatus,
  sessionVerifications,
} from './session-verification.schema';
import { canTransition, evaluateAttempt, isLive } from './verification-state';

/** How long a code stays valid. Short: it only has to survive being read aloud. */
const CODE_TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;

/** Booking states each ceremony may be opened from. */
const START_FROM: BookingStatus[] = ['CONFIRMED', 'CHECK_IN_PENDING'];
const END_FROM: BookingStatus[] = ['IN_PROGRESS', 'CHECK_OUT_PENDING'];

/**
 * The Session Verification domain.
 *
 * It owns proof that a host and a traveller actually met. The secret is issued
 * **to the traveller** and submitted **by the host**, so completing the ceremony
 * requires them to be in the same place — which is what makes a COMPLETED
 * booking, its recorded duration, and any later review trustworthy.
 *
 * `OTP` is today's method. The table stores a `method` discriminator and an
 * opaque `secret_hash`, so QR, NFC or BLE arrive as a new value plus a different
 * secret generator: the ceremony, the guards, the events and the booking
 * lifecycle are all unchanged.
 *
 * Bookings never generate codes. This service asks the booking to move its own
 * state, and announces what happened; Conversation and future consumers react.
 */
@Injectable()
export class SessionVerificationService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(VERIFICATION_PROVIDER) private readonly provider: VerificationProvider,
    private readonly bookingsService: BookingsService,
    private readonly hostsService: HostsService,
    private readonly config: AppConfigService,
    private readonly references: ReferenceService,
    private readonly events: EventEmitter2,
  ) {}

  /** Host opens check-in: booking → CHECK_IN_PENDING and a code goes to the traveller. */
  async startSession(userId: string, bookingId: string): Promise<SessionVerificationResponse> {
    const { booking } = await this.bookingsService.requireHostSessionBooking(
      userId,
      bookingId,
      START_FROM,
    );
    if (booking.status === 'CONFIRMED') {
      await this.bookingsService.beginCheckIn(bookingId);
    }
    return this.issue(booking, 'START');
  }

  /** Host submits the traveller's code: booking → IN_PROGRESS. */
  async verifyStart(
    userId: string,
    bookingId: string,
    code: string,
  ): Promise<SessionVerificationResponse> {
    const { booking } = await this.bookingsService.requireHostSessionBooking(userId, bookingId, [
      'CHECK_IN_PENDING',
    ]);
    const verification = await this.consume(booking, 'START', userId, code);

    const startedAt = verification.verifiedAt!;
    await this.bookingsService.markSessionStarted(bookingId, startedAt);
    await this.bookingsService.appendTimelineEvent(bookingId, {
      type: 'SESSION_VERIFIED',
      actorType: 'HOST',
      actorId: userId,
      message: 'Check-in verified.',
      metadata: { sessionReference: verification.reference, purpose: 'START' },
    });

    const event: SessionStartedEvent = {
      ...(await this.eventBase(booking, 'START', verification.method)),
      verificationId: verification.id,
      startedAt,
    };
    await this.events.emitAsync(SESSION_STARTED, event);

    return toSessionVerificationResponse(verification);
  }

  /** Host opens check-out: booking → CHECK_OUT_PENDING and a second code is issued. */
  async endSession(userId: string, bookingId: string): Promise<SessionVerificationResponse> {
    const { booking } = await this.bookingsService.requireHostSessionBooking(
      userId,
      bookingId,
      END_FROM,
    );
    if (booking.status === 'IN_PROGRESS') {
      await this.bookingsService.beginCheckOut(bookingId);
    }
    return this.issue(booking, 'END');
  }

  /** Host submits the second code: booking → COMPLETED, with a server-computed duration. */
  async verifyEnd(
    userId: string,
    bookingId: string,
    code: string,
  ): Promise<SessionVerificationResponse> {
    const { booking } = await this.bookingsService.requireHostSessionBooking(userId, bookingId, [
      'CHECK_OUT_PENDING',
    ]);
    const verification = await this.consume(booking, 'END', userId, code);

    const completedAt = verification.verifiedAt!;
    const { durationMinutes } = await this.bookingsService.markSessionCompleted(
      bookingId,
      completedAt,
    );
    await this.bookingsService.appendTimelineEvent(bookingId, {
      type: 'SESSION_VERIFIED',
      actorType: 'HOST',
      actorId: userId,
      message: 'Check-out verified.',
      metadata: { sessionReference: verification.reference, purpose: 'END' },
    });

    const event: SessionCompletedEvent = {
      ...(await this.eventBase(booking, 'END', verification.method)),
      verificationId: verification.id,
      completedAt,
      durationMinutes,
    };
    await this.events.emitAsync(SESSION_COMPLETED, event);

    return toSessionVerificationResponse(verification);
  }

  /** The current verification for a booking end, for the host's screen. */
  async getActive(
    userId: string,
    bookingId: string,
    purpose: VerificationPurpose,
  ): Promise<SessionVerificationResponse | null> {
    await this.bookingsService.requireHostSessionBooking(userId, bookingId, [
      ...START_FROM,
      ...END_FROM,
    ]);
    const row = await this.latest(bookingId, purpose);
    if (!row) {
      return null;
    }
    const settled = await this.expireIfLapsed(row);
    return toSessionVerificationResponse(settled);
  }

  // ---------------- internals ----------------

  /**
   * Mint a code, store only its hash, and hand the plaintext to the delivery
   * port for the traveller. Re-issuing supersedes any live code so a host cannot
   * widen the attack surface by requesting many at once.
   */
  private async issue(
    booking: BookingRow,
    purpose: VerificationPurpose,
  ): Promise<SessionVerificationResponse> {
    const existing = await this.latest(booking.id, purpose);
    if (existing && isLive(existing.status)) {
      await this.settle(existing, 'EXPIRED', {});
    }

    const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60_000);
    const reference = await this.references.next('SES');
    const challengeInput = {
      bookingReference: booking.reference,
      sessionReference: reference,
      purpose,
      travellerId: booking.travellerId,
      expiresAt,
    };
    const challenge = this.provider.issue(challengeInput);

    const [row] = await this.db
      .insert(sessionVerifications)
      .values({
        reference,
        bookingId: booking.id,
        purpose,
        method: challenge.method,
        status: 'ISSUED',
        secretHash: hashOtpCode(challenge.secret, this.config.otp.hashSecret),
        expiresAt,
        issuedToUserId: booking.travellerId,
        maxAttempts: MAX_ATTEMPTS,
      })
      .returning();

    // Only the traveller ever receives the secret; it is never returned to the
    // host, and only its hash is stored.
    await this.provider.deliver(challengeInput, challenge);

    const event: SessionVerificationIssuedEvent = {
      ...(await this.eventBase(booking, purpose, 'OTP')),
      verificationId: row!.id,
      expiresAt: expiresAt.getTime(),
    };
    await this.events.emitAsync(SESSION_VERIFICATION_ISSUED, event);

    return toSessionVerificationResponse(row!);
  }

  /**
   * Check a submitted code against the live verification, consuming an attempt
   * on failure and the whole verification on success.
   */
  private async consume(
    booking: BookingRow,
    purpose: VerificationPurpose,
    hostUserId: string,
    code: string,
  ): Promise<SessionVerificationRow> {
    const row = await this.latest(booking.id, purpose);
    if (!row) {
      throw new NotFoundException({
        code: 'VERIFICATION_NOT_FOUND',
        message: 'No verification has been started for this booking.',
      });
    }

    const current = await this.expireIfLapsed(row);
    if (current.status === 'VERIFIED') {
      throw new ConflictException({
        code: 'VERIFICATION_ALREADY_USED',
        message: 'This verification has already been completed.',
      });
    }
    if (!isLive(current.status)) {
      throw new BadRequestException({
        code: 'VERIFICATION_NOT_ACTIVE',
        message:
          current.status === 'EXPIRED'
            ? 'That code has expired. Start the session again to get a new one.'
            : 'Too many incorrect attempts. Start the session again to get a new code.',
      });
    }

    const matched = verifyOtpCode(code, current.secretHash, this.config.otp.hashSecret);
    const outcome = evaluateAttempt(matched, current.attemptCount, current.maxAttempts);

    if (!matched) {
      const settled = await this.settle(
        current,
        outcome.exhausted ? 'FAILED' : 'ISSUED',
        { attemptCount: outcome.attemptCount },
        outcome.exhausted,
      );
      const event: SessionVerificationFailedEvent = {
        ...(await this.eventBase(booking, purpose, current.method)),
        verificationId: settled.id,
        attemptCount: outcome.attemptCount,
        attemptsRemaining: outcome.attemptsRemaining,
      };
      await this.events.emitAsync(SESSION_VERIFICATION_FAILED, event);

      throw new BadRequestException({
        code: outcome.exhausted ? 'VERIFICATION_ATTEMPTS_EXHAUSTED' : 'VERIFICATION_CODE_INVALID',
        message: outcome.exhausted
          ? 'Too many incorrect attempts. Start the session again to get a new code.'
          : `That code is not correct. ${outcome.attemptsRemaining} attempt(s) remaining.`,
      });
    }

    return this.settle(current, 'VERIFIED', {
      verifiedAt: Date.now(),
      verifiedByUserId: hostUserId,
      attemptCount: outcome.attemptCount,
    });
  }

  /** Compare-and-set so two concurrent submissions cannot both consume a code. */
  private async settle(
    row: SessionVerificationRow,
    to: VerificationStatus,
    changes: Partial<SessionVerificationRow>,
    force = false,
  ): Promise<SessionVerificationRow> {
    // A wrong-but-not-final attempt keeps the status; only real moves are guarded.
    if (to !== row.status && !force && !canTransition(row.status, to)) {
      throw new BadRequestException({
        code: 'VERIFICATION_INVALID_TRANSITION',
        message: `A verification cannot go from ${row.status} to ${to}.`,
      });
    }

    const [updated] = await this.db
      .update(sessionVerifications)
      .set({ status: to, version: row.version + 1, ...changes })
      .where(
        and(
          eq(sessionVerifications.id, row.id),
          eq(sessionVerifications.status, row.status),
          eq(sessionVerifications.version, row.version),
        ),
      )
      .returning();

    if (!updated) {
      throw new ConflictException({
        code: 'VERIFICATION_STATE_CONFLICT',
        message: 'This verification was just updated. Try again.',
      });
    }
    return updated;
  }

  /** Lazy expiry: a lapsed code is settled EXPIRED on the next read or write. */
  private async expireIfLapsed(row: SessionVerificationRow): Promise<SessionVerificationRow> {
    if (!isLive(row.status) || row.expiresAt.getTime() > Date.now()) {
      return row;
    }
    const expired = await this.settle(row, 'EXPIRED', {});

    const booking = await this.bookingsService.findRowById(row.bookingId);
    if (booking) {
      const event: SessionVerificationExpiredEvent = {
        ...(await this.eventBase(booking, row.purpose, row.method)),
        verificationId: row.id,
      };
      await this.events.emitAsync(SESSION_VERIFICATION_EXPIRED, event);
    }
    return expired;
  }

  private async latest(
    bookingId: string,
    purpose: VerificationPurpose,
  ): Promise<SessionVerificationRow | null> {
    const [row] = await this.db
      .select()
      .from(sessionVerifications)
      .where(
        and(
          eq(sessionVerifications.bookingId, bookingId),
          eq(sessionVerifications.purpose, purpose),
        ),
      )
      .orderBy(desc(sessionVerifications.createdAt))
      .limit(1);
    return row ?? null;
  }

  /** The participants every session event carries. */
  private async eventBase(
    booking: BookingRow,
    purpose: VerificationPurpose,
    method: string,
  ): Promise<{
    bookingId: string;
    hostUserId: string;
    travellerId: string;
    purpose: VerificationPurpose;
    method: string;
  }> {
    const hostProfile = await this.hostsService.findProfileById(booking.hostId);
    return {
      bookingId: booking.id,
      hostUserId: hostProfile?.userId ?? '',
      travellerId: booking.travellerId,
      purpose,
      method,
    };
  }
}
