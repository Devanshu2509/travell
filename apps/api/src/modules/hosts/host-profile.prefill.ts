import type { NewHostProfileRow } from './host-profile.schema';

/**
 * The subset of host-application `form_data` used to prefill a profile. Kept
 * permissive (all optional) because the application schema can evolve; only the
 * fields we can safely map are read, and sensible fallbacks fill the rest. This
 * runs exactly once at approval — the host edits everything afterwards.
 */
export interface ApplicationFormData {
  aboutYou?: { displayName?: string; headline?: string; about?: string };
  hosting?: { primaryCity?: string; languages?: string[]; categories?: string[]; areas?: string[] };
  socials?: Record<string, unknown>;
}

const DEFAULT_HERO = 'https://picsum.photos/seed/travell-host/800/600';

/**
 * Map an approved application's answers to a new DRAFT host profile row.
 * Specialties are NOT on the row — they live in `host_specialties`; use
 * {@link specialtySlugsFromApplication} to seed those links.
 */
export function profileFromApplication(
  userId: string,
  formData: ApplicationFormData,
): NewHostProfileRow {
  const about = formData.aboutYou ?? {};
  const hosting = formData.hosting ?? {};
  return {
    userId,
    displayName: about.displayName?.trim() || 'New Host',
    headline: about.headline?.trim() || 'Local host on Travell',
    bio: about.about?.trim() || null,
    primaryCity: hosting.primaryCity?.trim() || 'Unknown',
    country: 'India',
    cities: hosting.areas ?? [],
    languages: hosting.languages ?? [],
    heroImageUrl: DEFAULT_HERO,
    socials: formData.socials ?? null,
    status: 'DRAFT',
  };
}

/** The specialty category slugs the applicant selected (for host_specialties). */
export function specialtySlugsFromApplication(formData: ApplicationFormData): string[] {
  return formData.hosting?.categories ?? [];
}
