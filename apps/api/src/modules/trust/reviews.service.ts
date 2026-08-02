import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { and, desc, eq, inArray } from 'drizzle-orm';

import {
  REVIEW_CREATED,
  REVIEW_EDITED,
  REVIEW_REPLY_CREATED,
  type ReviewCreatedEvent,
  type ReviewEditedEvent,
  type ReviewReplyCreatedEvent,
} from '../../common/events/domain-events';
import { ReferenceService } from '../../common/reference/reference.service';
import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import { BookingsService } from '../bookings/bookings.service';
import { HostsService } from '../hosts/hosts.service';
import { UsersService } from '../users/users.service';
import {
  type HostReviewsResponse,
  type ReviewAuthor,
  type ReviewResponse,
  toReviewResponse,
} from './review-response';
import {
  REPLY_MAX_LENGTH,
  REVIEW_TEXT_MAX_LENGTH,
  computeReputation,
  isEditable,
  normaliseText,
  reviewDeadline,
  validateRatings,
} from './review-rules';
import {
  type ReviewReplyRow,
  type ReviewRow,
  reviewEvents,
  reviewReplies,
  reviews,
} from './review.schema';
import type { CreateReplyDto, CreateReviewDto, UpdateReviewDto } from './dto/review.dto';

/**
 * The Trust domain — reviews and the reputation derived from them.
 *
 * Reviews belong to hosts, never to experiences: this marketplace sells people,
 * so reputation accrues to a person across everything they show travellers.
 *
 * A review is only possible on a COMPLETED booking, and completion requires a
 * paid trip plus a two-sided verified session. That chain — not a moderation
 * queue — is what makes reviews here unforgeable.
 *
 * Trust reads bookings and identities but writes to neither; it announces what
 * happened and lets Conversation, notifications and ranking react.
 */
@Injectable()
export class ReviewsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly bookingsService: BookingsService,
    private readonly usersService: UsersService,
    private readonly hostsService: HostsService,
    private readonly references: ReferenceService,
    private readonly events: EventEmitter2,
  ) {}

  /** Traveller reviews the host on a completed booking. */
  async create(travellerId: string, dto: CreateReviewDto): Promise<ReviewResponse> {
    const booking = await this.bookingsService.getRowForTraveller(dto.bookingId, travellerId);

    if (booking.status !== 'COMPLETED') {
      throw new BadRequestException({
        code: 'BOOKING_NOT_COMPLETED',
        message: 'You can only review a booking once the experience is complete.',
      });
    }
    if (booking.actualCompletedAt && Date.now() > reviewDeadline(booking.actualCompletedAt)) {
      throw new BadRequestException({
        code: 'REVIEW_WINDOW_CLOSED',
        message: 'The window for reviewing this booking has closed.',
      });
    }

    const [existing] = await this.db
      .select({ id: reviews.id })
      .from(reviews)
      .where(eq(reviews.bookingId, dto.bookingId))
      .limit(1);
    if (existing) {
      throw new ConflictException({
        code: 'REVIEW_ALREADY_EXISTS',
        message: 'You have already reviewed this booking.',
      });
    }

    const ratingIssues = validateRatings(dto);
    if (ratingIssues.length > 0) {
      throw new BadRequestException({
        code: 'INVALID_RATINGS',
        message: 'Some ratings are not valid.',
        details: ratingIssues,
      });
    }

    const text = normaliseText(dto.reviewText, REVIEW_TEXT_MAX_LENGTH);
    if (!text.ok) {
      throw new BadRequestException({ code: 'INVALID_REVIEW_TEXT', message: text.error! });
    }

    const reference = await this.references.next('REV');
    const review = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(reviews)
        .values({
          reference,
          bookingId: dto.bookingId,
          hostId: booking.hostId,
          travellerId,
          overallRating: dto.overallRating,
          communicationRating: dto.communicationRating ?? null,
          friendlinessRating: dto.friendlinessRating ?? null,
          knowledgeRating: dto.knowledgeRating ?? null,
          punctualityRating: dto.punctualityRating ?? null,
          reviewText: text.value,
          wouldBookAgain: dto.wouldBookAgain ?? null,
          status: 'VISIBLE',
        })
        .returning();
      await tx.insert(reviewEvents).values({
        reviewId: row!.id,
        type: 'CREATED',
        actorType: 'TRAVELLER',
        actorId: travellerId,
        metadata: { overallRating: dto.overallRating },
      });
      return row!;
    });

    // The booking is where a traveller sees their whole trip, so record it there
    // too — carrying the reference, which is how the booking surfaces it.
    await this.bookingsService.appendTimelineEvent(booking.id, {
      type: 'REVIEW_SUBMITTED',
      actorType: 'TRAVELLER',
      actorId: travellerId,
      message: `Reviewed ${dto.overallRating}/5.`,
      metadata: { reviewReference: reference, overallRating: dto.overallRating },
    });

    const hostProfile = await this.hostsService.findProfileById(booking.hostId);
    const event: ReviewCreatedEvent = {
      reviewId: review.id,
      reference,
      bookingId: booking.id,
      hostProfileId: booking.hostId,
      hostUserId: hostProfile?.userId ?? '',
      travellerId,
      overallRating: review.overallRating,
      createdAt: review.createdAt,
    };
    await this.events.emitAsync(REVIEW_CREATED, event);

    return this.present(review);
  }

  /** Revise your own review, inside the 48-hour window. */
  async update(
    travellerId: string,
    reviewId: string,
    dto: UpdateReviewDto,
  ): Promise<ReviewResponse> {
    const review = await this.requireById(reviewId);
    if (review.travellerId !== travellerId) {
      throw new ForbiddenException({
        code: 'REVIEW_FORBIDDEN',
        message: 'You can only edit your own review.',
      });
    }
    if (!isEditable(review)) {
      throw new BadRequestException({
        code: 'REVIEW_EDIT_WINDOW_CLOSED',
        message: 'Reviews can only be edited within 48 hours of posting.',
      });
    }

    const merged = {
      overallRating: dto.overallRating ?? review.overallRating,
      communicationRating: dto.communicationRating ?? review.communicationRating,
      friendlinessRating: dto.friendlinessRating ?? review.friendlinessRating,
      knowledgeRating: dto.knowledgeRating ?? review.knowledgeRating,
      punctualityRating: dto.punctualityRating ?? review.punctualityRating,
    };
    const ratingIssues = validateRatings(merged);
    if (ratingIssues.length > 0) {
      throw new BadRequestException({
        code: 'INVALID_RATINGS',
        message: 'Some ratings are not valid.',
        details: ratingIssues,
      });
    }

    const changes: Partial<ReviewRow> = { ...merged, editedAt: Date.now() };
    if (dto.reviewText !== undefined) {
      const text = normaliseText(dto.reviewText, REVIEW_TEXT_MAX_LENGTH);
      if (!text.ok) {
        throw new BadRequestException({ code: 'INVALID_REVIEW_TEXT', message: text.error! });
      }
      changes.reviewText = text.value;
    }
    if (dto.wouldBookAgain !== undefined) {
      changes.wouldBookAgain = dto.wouldBookAgain;
    }

    const updated = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(reviews)
        .set(changes)
        .where(eq(reviews.id, reviewId))
        .returning();
      await tx.insert(reviewEvents).values({
        reviewId,
        type: 'EDITED',
        actorType: 'TRAVELLER',
        actorId: travellerId,
        metadata: { overallRating: row!.overallRating },
      });
      return row!;
    });

    const event: ReviewEditedEvent = {
      reviewId: updated.id,
      bookingId: updated.bookingId,
      hostProfileId: updated.hostId,
      overallRating: updated.overallRating,
      editedAt: updated.editedAt!,
    };
    this.events.emit(REVIEW_EDITED, event);

    return this.present(updated);
  }

  /** The signed-in traveller's own reviews, newest first. */
  async listForTraveller(travellerId: string): Promise<ReviewResponse[]> {
    const rows = await this.db
      .select()
      .from(reviews)
      .where(eq(reviews.travellerId, travellerId))
      .orderBy(desc(reviews.createdAt));
    return this.presentMany(rows);
  }

  /** One review, publicly readable. */
  async getById(reviewId: string): Promise<ReviewResponse> {
    return this.present(await this.requireById(reviewId));
  }

  /**
   * A host's public reputation and recent reviews.
   *
   * This lives in Trust rather than on the host profile so the dependency arrow
   * stays one-way: Trust reads hosts and bookings, and nothing reads Trust.
   */
  async listForHost(hostProfileId: string): Promise<HostReviewsResponse> {
    const rows = await this.db
      .select()
      .from(reviews)
      .where(and(eq(reviews.hostId, hostProfileId), eq(reviews.status, 'VISIBLE')))
      .orderBy(desc(reviews.createdAt));

    return {
      summary: computeReputation(rows),
      reviews: await this.presentMany(rows),
    };
  }

  /** The host answers a review — once. */
  async reply(userId: string, reviewId: string, dto: CreateReplyDto): Promise<ReviewResponse> {
    const review = await this.requireById(reviewId);

    const hostProfile = await this.hostsService.findProfileByUserId(userId);
    if (!hostProfile || hostProfile.id !== review.hostId) {
      throw new ForbiddenException({
        code: 'REVIEW_REPLY_FORBIDDEN',
        message: 'Only the reviewed host can reply.',
      });
    }

    const [existing] = await this.db
      .select({ id: reviewReplies.id })
      .from(reviewReplies)
      .where(eq(reviewReplies.reviewId, reviewId))
      .limit(1);
    if (existing) {
      throw new ConflictException({
        code: 'REPLY_ALREADY_EXISTS',
        message: 'You have already replied to this review.',
      });
    }

    const text = normaliseText(dto.reply, REPLY_MAX_LENGTH, true);
    if (!text.ok) {
      throw new BadRequestException({ code: 'INVALID_REPLY', message: text.error! });
    }

    const reply = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(reviewReplies)
        .values({
          reviewId,
          hostId: review.hostId,
          authorUserId: userId,
          reply: text.value!,
        })
        .returning();
      await tx.insert(reviewEvents).values({
        reviewId,
        type: 'REPLIED',
        actorType: 'HOST',
        actorId: userId,
      });
      return row!;
    });

    await this.bookingsService.appendTimelineEvent(review.bookingId, {
      type: 'HOST_REPLIED',
      actorType: 'HOST',
      actorId: userId,
      message: 'The host replied to your review.',
    });

    const event: ReviewReplyCreatedEvent = {
      reviewId,
      replyId: reply.id,
      bookingId: review.bookingId,
      hostProfileId: review.hostId,
      hostUserId: userId,
      travellerId: review.travellerId,
      createdAt: reply.createdAt,
    };
    this.events.emit(REVIEW_REPLY_CREATED, event);

    return this.present(review);
  }

  // ---------------- internals ----------------

  private async requireById(reviewId: string): Promise<ReviewRow> {
    const [row] = await this.db.select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
    if (!row) {
      throw new NotFoundException({ code: 'REVIEW_NOT_FOUND', message: 'Review not found.' });
    }
    return row;
  }

  private async present(review: ReviewRow): Promise<ReviewResponse> {
    const [presented] = await this.presentMany([review]);
    return presented!;
  }

  /** Resolve authors and replies for a set of reviews in two queries (no N+1). */
  private async presentMany(rows: ReviewRow[]): Promise<ReviewResponse[]> {
    if (rows.length === 0) {
      return [];
    }

    const [authors, replies] = await Promise.all([
      this.usersService.findManyByIds([...new Set(rows.map((row) => row.travellerId))]),
      this.db
        .select()
        .from(reviewReplies)
        .where(
          inArray(
            reviewReplies.reviewId,
            rows.map((row) => row.id),
          ),
        ),
    ]);

    const replyByReview = new Map<string, ReviewReplyRow>(
      replies.map((reply) => [reply.reviewId, reply]),
    );

    return rows.map((row) => {
      const user = authors.get(row.travellerId);
      const author: ReviewAuthor = {
        id: row.travellerId,
        name: user?.fullName ?? null,
        avatarUrl: user?.profilePictureUrl ?? null,
      };
      return toReviewResponse(row, author, replyByReview.get(row.id) ?? null);
    });
  }
}
