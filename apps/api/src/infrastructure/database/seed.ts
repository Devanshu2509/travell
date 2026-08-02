import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import {
  CATEGORY_SEED,
  EXPERIENCE_SEED,
  HOST_SEED,
  seedCoverImageUrl,
  seedGalleryImageUrls,
  seedHostAvatarUrl,
  seedHostGalleryUrls,
  seedHostHeroImageUrl,
} from '../../modules/experiences/experiences.seed-data';
import {
  categories,
  experiences,
  type NewExperienceRow,
} from '../../modules/experiences/experiences.schema';
import { admins } from '../../modules/administration/admin.schema';
import { SUPER_ADMIN_SEED, seedAdmin } from '../../modules/administration/admin.seed';
import { hostProfiles } from '../../modules/hosts/host-profile.schema';
import { hostSpecialties } from '../../modules/hosts/host-specialty.schema';
import { users } from '../../modules/users/users.schema';

/**
 * Seeds the host-first marketplace: categories, a set of demo host accounts +
 * PUBLISHED host profiles, and each host's example experiences. Safe to re-run —
 * categories/users/profiles upsert by their natural key and experiences are
 * fully replaced (delete + reinsert). Every experience is assigned to the first
 * host whose specialties cover its category, so hosts own their examples.
 *
 * Run with `pnpm --filter @travell/api db:seed`.
 */
async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not set — cannot seed.');
  }

  const client = postgres(url, { max: 1 });
  const db = drizzle(client, { schema: { admins, categories, experiences, hostProfiles, users } });

  try {
    // --- Platform administrator ---
    // Runs first and independently: an operator needs a way into the panel even
    // if the demo marketplace data is never seeded.
    const admin = await seedAdmin(db, SUPER_ADMIN_SEED);
    console.log(
      admin.created
        ? `Created super admin ${admin.email} (password hashed with scrypt).`
        : `Super admin ${admin.email} already exists — left untouched.`,
    );

    // --- Categories (specialties) ---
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

    // --- Hosts: a demo user + PUBLISHED profile per seeded host ---
    const profileIdByKey = new Map<string, string>();
    for (const host of HOST_SEED) {
      const email = `${host.key}@hosts.travell.demo`;

      const [existingUser] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      const userId =
        existingUser?.id ??
        (
          await db
            .insert(users)
            .values({
              email,
              emailVerifiedAt: Date.now(),
              fullName: host.displayName,
              city: host.primaryCity,
              country: host.country,
              onboardingState: 'ONBOARDING_COMPLETED',
              hostStatus: 'APPROVED',
            })
            .returning()
        )[0]!.id;

      const profileValues = {
        userId,
        displayName: host.displayName,
        headline: host.headline,
        bio: host.bio,
        primaryCity: host.primaryCity,
        country: host.country,
        cities: host.cities,
        languages: host.languages,
        avatarUrl: seedHostAvatarUrl(host.key),
        heroImageUrl: seedHostHeroImageUrl(host.key),
        galleryImages: seedHostGalleryUrls(host.key),
        fromPriceAmount: host.fromPriceAmount,
        fromPriceCurrency: host.fromPriceCurrency,
        trending: host.trending,
        status: 'PUBLISHED' as const,
      };

      const [profile] = await db
        .insert(hostProfiles)
        .values(profileValues)
        .onConflictDoUpdate({ target: hostProfiles.userId, set: profileValues })
        .returning();
      profileIdByKey.set(host.key, profile!.id);
    }
    console.log(`Seeded ${HOST_SEED.length} hosts.`);

    const idBySlug = new Map((await db.select().from(categories)).map((row) => [row.slug, row.id]));

    // --- Host specialties (many-to-many host_profiles ↔ categories) ---
    // Fully replaced each run so specialty edits don't leave stale links.
    await db.delete(hostSpecialties);
    const specialtyLinks = HOST_SEED.flatMap((host) =>
      host.specialties.map((slug) => {
        const categoryId = idBySlug.get(slug);
        if (!categoryId) {
          throw new Error(`Unknown specialty slug in host seed: ${slug}`);
        }
        return { hostProfileId: profileIdByKey.get(host.key)!, categoryId };
      }),
    );
    await db.insert(hostSpecialties).values(specialtyLinks);
    console.log(`Seeded ${specialtyLinks.length} host specialties.`);

    // --- Experiences (a host's example activities) ---

    const rows: NewExperienceRow[] = EXPERIENCE_SEED.map((experience, index) => {
      const categoryId = idBySlug.get(experience.categorySlug);
      if (!categoryId) {
        throw new Error(`Unknown category slug in seed: ${experience.categorySlug}`);
      }
      const host = HOST_SEED.find((h) => h.specialties.includes(experience.categorySlug));
      if (!host) {
        throw new Error(`No seeded host covers category: ${experience.categorySlug}`);
      }
      return {
        hostId: profileIdByKey.get(host.key)!,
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
