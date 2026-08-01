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

import { users } from '../users/users.schema';

/**
 * Host profile visibility. Only `PUBLISHED` profiles are discoverable in the
 * marketplace. A profile is created as `DRAFT` (prefilled once from the approved
 * application) and the host publishes it later; `PAUSED` supports future
 * self-service hiding. The publish workflow itself is a later milestone — for
 * now demo profiles are seeded as `PUBLISHED`.
 */
export const hostProfileStatusEnum = pgEnum('host_profile_status', [
  'DRAFT',
  'PUBLISHED',
  'PAUSED',
]);

/**
 * A host's public, editable, marketing profile — the primary entity travellers
 * discover, trust and (later) book. Deliberately separate from
 * `host_applications`: the application is an immutable approval record, whereas
 * this profile is the living marketplace data. Application answers may prefill
 * it once on approval; after that the two are independent and the marketplace
 * only ever reads this table.
 *
 * A host's specialties live in the `host_specialties` join table (many-to-many
 * with `categories`), not on this row. Money is integer minor units + ISO-4217
 * (project convention).
 */
export const hostProfiles = pgTable(
  'host_profiles',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id),

    displayName: text('display_name').notNull(),
    headline: text('headline').notNull(),
    bio: text('bio'),

    primaryCity: text('primary_city').notNull(),
    country: text('country').notNull(),
    cities: text('cities').array(),
    languages: text('languages').array(),

    avatarUrl: text('avatar_url'),
    heroImageUrl: text('hero_image_url').notNull(),
    galleryImages: text('gallery_images').array(),

    // "Starting from" price shown on cards. Null until the host sets pricing.
    fromPriceAmount: integer('from_price_amount'),
    fromPriceCurrency: text('from_price_currency'),

    // Powers the "Trending hosts" rail. A signal, not manual curation — today a
    // simple flag; later derivable from bookings/views/reviews without changing
    // the API shape.
    trending: boolean('trending').notNull().default(false),
    status: hostProfileStatusEnum('status').notNull().default('DRAFT'),
    socials: jsonb('socials'),

    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now())
      .$onUpdateFn(() => Date.now()),
    deletedAt: bigint('deleted_at', { mode: 'number' }),
  },
  (table) => [
    index('host_profiles_status_idx').on(table.status),
    index('host_profiles_trending_idx').on(table.trending),
  ],
);

export type HostProfileRow = typeof hostProfiles.$inferSelect;
export type NewHostProfileRow = typeof hostProfiles.$inferInsert;
