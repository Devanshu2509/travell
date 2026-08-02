import { bigint, boolean, index, integer, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { v7 as uuidv7 } from 'uuid';

import { hostProfiles } from '../hosts/host-profile.schema';

/**
 * Experience lifecycle. Only PUBLISHED experiences surface in the Home feed.
 * DRAFT/ARCHIVED exist so the same table supports authoring/retirement later
 * without a schema change.
 */
export const experienceStatusEnum = pgEnum('experience_status', ['DRAFT', 'PUBLISHED', 'ARCHIVED']);

/**
 * Experience categories (Food Walks, Hidden Gems, …). Kept as a first-class
 * table (not an enum) so the set can grow via seed/admin later. `icon` stores an
 * Ionicons name so the mobile chip renders without a client-side lookup table;
 * `sortOrder` gives the feed a stable, curated ordering.
 */
export const categories = pgTable('categories', {
  id: uuid('id')
    .primaryKey()
    .$defaultFn(() => uuidv7()),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  icon: text('icon').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: bigint('created_at', { mode: 'number' })
    .notNull()
    .$defaultFn(() => Date.now()),
  updatedAt: bigint('updated_at', { mode: 'number' })
    .notNull()
    .$defaultFn(() => Date.now())
    .$onUpdateFn(() => Date.now()),
});

/**
 * An example experience — a host's portfolio item demonstrating the kind of
 * activity they can provide. NOT a bookable product: it always belongs to a
 * host (`host_id`) and is shown inside that host's profile. Money is stored as
 * integer minor units + an ISO-4217 currency (project convention);
 * `duration_minutes` is a plain integer. Scheduling, availability, reviews, etc.
 * are deliberately out of scope.
 */
export const experiences = pgTable(
  'experiences',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    hostId: uuid('host_id')
      .notNull()
      .references(() => hostProfiles.id),
    title: text('title').notNull(),
    shortDescription: text('short_description').notNull(),
    coverImageUrl: text('cover_image_url').notNull(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id),
    city: text('city').notNull(),
    country: text('country').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    priceAmount: integer('price_amount').notNull(), // minor units (e.g. paise/cents)
    priceCurrency: text('price_currency').notNull(), // ISO-4217, e.g. "INR"
    language: text('language').notNull(),
    maxParticipants: integer('max_participants').notNull(),
    status: experienceStatusEnum('status').notNull().default('DRAFT'),
    // Marks the curated "Featured" rail on Home. Minimal flag — not a ranking system.
    featured: boolean('featured').notNull().default(false),
    /** The host's chosen order within their own portfolio. */
    sortOrder: integer('sort_order').notNull().default(0),

    // --- Detail-page fields (read-only; only rendered on Experience Details) ---
    fullDescription: text('full_description'),
    meetingPoint: text('meeting_point'),
    whatsIncluded: text('whats_included').array(),
    whatToBring: text('what_to_bring').array(),
    cancellationPolicy: text('cancellation_policy'),
    safetyInformation: text('safety_information'),
    galleryImages: text('gallery_images').array(),

    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now())
      .$onUpdateFn(() => Date.now()),
    /** Soft delete — a removed example stays out of every read but survives audit. */
    deletedAt: bigint('deleted_at', { mode: 'number' }),
  },
  (table) => [
    index('experiences_status_idx').on(table.status),
    index('experiences_category_idx').on(table.categoryId),
    index('experiences_host_idx').on(table.hostId),
  ],
);

export type CategoryRow = typeof categories.$inferSelect;
export type NewCategoryRow = typeof categories.$inferInsert;
export type ExperienceRow = typeof experiences.$inferSelect;
export type NewExperienceRow = typeof experiences.$inferInsert;
