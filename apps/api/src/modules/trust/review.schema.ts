import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { v7 as uuidv7 } from 'uuid';

import { bookings } from '../bookings/booking.schema';
import { hostProfiles } from '../hosts/host-profile.schema';
import { users } from '../users/users.schema';

/**
 * `VISIBLE` — counted in reputation and shown publicly.
 * `HIDDEN` — withheld pending moderation; excluded from reputation.
 * `REMOVED` — taken down. The row survives so history and audit stay intact.
 *
 * A review is never hard-deleted: reputation must be reproducible from the
 * record, and a vanished review is indistinguishable from one that never existed.
 */
export const reviewStatusEnum = pgEnum('review_status', ['VISIBLE', 'HIDDEN', 'REMOVED']);

/**
 * A traveller's review of a host.
 *
 * Reviews belong to **hosts**, never to experiences: the marketplace sells
 * people, so reputation must accrue to a person across everything they show
 * travellers rather than fragmenting across activities.
 *
 * `booking_id` is unique — exactly one review per completed booking. That single
 * constraint is what makes reviews unforgeable: a booking only reaches COMPLETED
 * through a paid trip and a two-sided verified session, so a review cannot exist
 * without a real meeting behind it.
 */
export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    /** Human-quotable code (TRV-REV-20260801-000001). */
    reference: text('review_reference').notNull().unique(),

    /** One review per booking — the anti-fraud invariant, enforced by the database. */
    bookingId: uuid('booking_id')
      .notNull()
      .unique()
      .references(() => bookings.id),
    hostId: uuid('host_id')
      .notNull()
      .references(() => hostProfiles.id),
    travellerId: uuid('traveller_id')
      .notNull()
      .references(() => users.id),

    /** Headline score, 1–5. The only rating that is required. */
    overallRating: integer('overall_rating').notNull(),
    /** Optional breakdown — travellers may skip categories they can't judge. */
    communicationRating: integer('communication_rating'),
    friendlinessRating: integer('friendliness_rating'),
    knowledgeRating: integer('knowledge_rating'),
    punctualityRating: integer('punctuality_rating'),

    reviewText: text('review_text'),
    /** Drives the recommendation percentage on a host's profile. */
    wouldBookAgain: boolean('would_book_again'),

    status: reviewStatusEnum('status').notNull().default('VISIBLE'),

    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now())
      .$onUpdateFn(() => Date.now()),
    /** Set on the first edit; readers show "edited" rather than silently changing. */
    editedAt: bigint('edited_at', { mode: 'number' }),
  },
  (table) => [
    index('reviews_host_idx').on(table.hostId, table.status, table.createdAt),
    index('reviews_traveller_idx').on(table.travellerId, table.createdAt),
  ],
);

/**
 * The host's single public response to a review.
 *
 * `review_id` is unique: a host answers once. Unlimited replies would turn a
 * review into an argument, and the traveller has no right of further reply.
 */
export const reviewReplies = pgTable(
  'review_replies',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    reviewId: uuid('review_id')
      .notNull()
      .unique()
      .references(() => reviews.id),
    hostId: uuid('host_id')
      .notNull()
      .references(() => hostProfiles.id),
    /** The replying user, for audit — the profile may change hands in theory. */
    authorUserId: uuid('author_user_id')
      .notNull()
      .references(() => users.id),
    reply: text('reply').notNull(),

    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now())
      .$onUpdateFn(() => Date.now()),
  },
  (table) => [index('review_replies_host_idx').on(table.hostId)],
);

/**
 * Append-only history of what happened to a review — created, edited, replied
 * to, removed. Mirrors `booking_events`; the evidence trail behind a public
 * reputation score.
 */
export const reviewEvents = pgTable(
  'review_events',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    reviewId: uuid('review_id')
      .notNull()
      .references(() => reviews.id),
    type: text('type').notNull(), // CREATED | EDITED | REPLIED | REMOVED
    actorType: text('actor_type').notNull(), // TRAVELLER | HOST | SYSTEM | ADMIN
    actorId: uuid('actor_id'),
    message: text('message'),
    metadata: jsonb('metadata'),
    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (table) => [index('review_events_review_idx').on(table.reviewId, table.createdAt)],
);

export type ReviewRow = typeof reviews.$inferSelect;
export type NewReviewRow = typeof reviews.$inferInsert;
export type ReviewReplyRow = typeof reviewReplies.$inferSelect;
export type ReviewEventRow = typeof reviewEvents.$inferSelect;
export type ReviewStatus = ReviewRow['status'];
