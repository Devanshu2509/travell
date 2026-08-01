import { bigint, index, pgTable, primaryKey, uuid } from 'drizzle-orm/pg-core';

import { categories } from '../experiences/experiences.schema';
import { hostProfiles } from './host-profile.schema';

/**
 * Many-to-many link between a host and the categories they specialise in — the
 * relational replacement for the old `host_profiles.specialties` slug array.
 * Reuses the existing `categories` table (categories double as host specialties)
 * so there is a single taxonomy. The composite primary key enforces uniqueness
 * per (host, category); the category index powers future "hosts who specialise
 * in X" queries. Metadata columns (display order, primary/verified specialty,
 * years of experience) can be added here later without touching either side.
 */
export const hostSpecialties = pgTable(
  'host_specialties',
  {
    hostProfileId: uuid('host_profile_id')
      .notNull()
      .references(() => hostProfiles.id),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id),
    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (table) => [
    primaryKey({ columns: [table.hostProfileId, table.categoryId] }),
    index('host_specialties_category_idx').on(table.categoryId),
  ],
);

export type HostSpecialtyRow = typeof hostSpecialties.$inferSelect;
export type NewHostSpecialtyRow = typeof hostSpecialties.$inferInsert;
