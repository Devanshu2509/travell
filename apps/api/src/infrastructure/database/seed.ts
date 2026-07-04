import 'dotenv/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import {
  CATEGORY_SEED,
  EXPERIENCE_SEED,
  seedCoverImageUrl,
  seedGalleryImageUrls,
} from '../../modules/experiences/experiences.seed-data';
import {
  categories,
  experiences,
  type NewExperienceRow,
} from '../../modules/experiences/experiences.schema';

/**
 * Seeds marketplace categories and experiences. Safe to re-run:
 * categories upsert by slug; experiences are fully replaced (delete + reinsert)
 * so re-running refreshes every field — including detail fields — without
 * duplicating rows. Nothing references experiences yet, so replacing them is
 * safe. Extend the arrays in `experiences.seed-data.ts` and re-run
 * `pnpm --filter @travell/api db:seed`.
 */
async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set — cannot seed.');
  }

  const client = postgres(url, { max: 1 });
  const db = drizzle(client, { schema: { categories, experiences } });

  try {
    for (const category of CATEGORY_SEED) {
      await db
        .insert(categories)
        .values(category)
        .onConflictDoUpdate({
          target: categories.slug,
          set: { name: category.name, icon: category.icon, sortOrder: category.sortOrder },
        });
    }
    console.log(`Seeded ${CATEGORY_SEED.length} categories.`);

    const idBySlug = new Map((await db.select().from(categories)).map((row) => [row.slug, row.id]));

    const rows: NewExperienceRow[] = EXPERIENCE_SEED.map((experience, index) => {
      const categoryId = idBySlug.get(experience.categorySlug);
      if (!categoryId) {
        throw new Error(`Unknown category slug in seed: ${experience.categorySlug}`);
      }
      return {
        title: experience.title,
        shortDescription: experience.shortDescription,
        fullDescription: experience.fullDescription,
        coverImageUrl: seedCoverImageUrl(index),
        galleryImages: seedGalleryImageUrls(index),
        categoryId,
        city: experience.city,
        country: experience.country,
        durationMinutes: experience.durationMinutes,
        priceAmount: experience.priceAmount,
        priceCurrency: experience.priceCurrency,
        language: experience.language,
        maxParticipants: experience.maxParticipants,
        meetingPoint: experience.meetingPoint,
        whatsIncluded: experience.whatsIncluded,
        whatToBring: experience.whatToBring,
        cancellationPolicy: experience.cancellationPolicy,
        safetyInformation: experience.safetyInformation,
        status: experience.status,
        featured: experience.featured,
      };
    });

    await db.delete(experiences);
    await db.insert(experiences).values(rows);
    console.log(`Seeded ${rows.length} experiences.`);
  } finally {
    await client.end();
  }
}

main()
  .then(() => {
    console.log('Seed complete.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
