import type { HostProfileRow } from './host-profile.schema';

/** One item on the host's set-up checklist. */
export interface CompletenessItem {
  field: string;
  label: string;
  /** What the host must do, shown when the item is outstanding. */
  hint: string;
  complete: boolean;
}

export interface ProfileCompleteness {
  /** 0–100. Publishing requires 100. */
  percentage: number;
  complete: boolean;
  items: CompletenessItem[];
  /** Just the outstanding items, for a compact "still to do" list. */
  missing: CompletenessItem[];
}

const MIN_BIO_LENGTH = 30;

/** What the completeness check needs to know about a host's portfolio. */
export interface CompletenessContext {
  specialtyCount: number;
  experienceCount: number;
}

/**
 * The host's set-up checklist, and the gate on publishing.
 *
 * Every item here is something a traveller needs in order to decide whether to
 * spend a day with this person — a profile missing any of them is not ready to
 * compete for bookings, which is why publishing requires all of them rather than
 * a subset. The same function drives both the progress bar and the publish
 * guard, so the UI can never disagree with the server about what's outstanding.
 */
export function computeCompleteness(
  profile: HostProfileRow,
  context: CompletenessContext,
): ProfileCompleteness {
  const items: CompletenessItem[] = [
    {
      field: 'displayName',
      label: 'Display name',
      hint: 'Add the name travellers will see.',
      complete: Boolean(profile.displayName?.trim()),
    },
    {
      field: 'headline',
      label: 'Headline',
      hint: 'Add a short line describing what you offer.',
      complete: Boolean(profile.headline?.trim()),
    },
    {
      field: 'bio',
      label: 'About you',
      hint: `Write at least ${MIN_BIO_LENGTH} characters about yourself.`,
      complete: (profile.bio?.trim().length ?? 0) >= MIN_BIO_LENGTH,
    },
    {
      field: 'primaryCity',
      label: 'City',
      hint: 'Tell travellers where you host.',
      complete: Boolean(profile.primaryCity?.trim()),
    },
    {
      field: 'avatarUrl',
      label: 'Profile photo',
      hint: 'Add a photo of yourself — travellers book people.',
      complete: Boolean(profile.avatarUrl?.trim()),
    },
    {
      field: 'heroImageUrl',
      label: 'Cover photo',
      hint: 'Add a cover photo for your profile.',
      complete: Boolean(profile.heroImageUrl?.trim()),
    },
    {
      field: 'galleryImages',
      label: 'Gallery',
      hint: 'Add at least one photo to your gallery.',
      complete: (profile.galleryImages ?? []).length > 0,
    },
    {
      field: 'languages',
      label: 'Languages',
      hint: 'Add at least one language you host in.',
      complete: (profile.languages ?? []).length > 0,
    },
    {
      field: 'specialties',
      label: 'Specialties',
      hint: 'Choose at least one specialty.',
      complete: context.specialtyCount > 0,
    },
    {
      field: 'pricing',
      label: 'Starting price',
      hint: 'Set the price your trips start from.',
      complete: profile.fromPriceAmount !== null && profile.fromPriceCurrency !== null,
    },
    {
      field: 'experiences',
      label: 'Example experiences',
      hint: 'Add at least one example of what you can show people.',
      complete: context.experienceCount > 0,
    },
  ];

  const done = items.filter((item) => item.complete).length;
  const percentage = Math.round((done / items.length) * 100);

  return {
    percentage,
    complete: done === items.length,
    items,
    missing: items.filter((item) => !item.complete),
  };
}
