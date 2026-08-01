import type { ApplicationFormData, IdType } from '../../api/types';

/** Ordered steps in the stepper (content sections + a final review). */
export const APPLICATION_STEPS = [
  'aboutYou',
  'hosting',
  'experience',
  'verification',
  'emergencyContact',
  'socials',
  'agreements',
  'review',
] as const;

export type StepKey = (typeof APPLICATION_STEPS)[number];

export const STEP_TITLES: Record<StepKey, string> = {
  aboutYou: 'About you',
  hosting: 'Hosting information',
  experience: 'Your experience',
  verification: 'Verification',
  emergencyContact: 'Emergency contact',
  socials: 'Social links',
  agreements: 'Agreements',
  review: 'Review & submit',
};

export const LANGUAGES = [
  'English',
  'Spanish',
  'French',
  'German',
  'Hindi',
  'Arabic',
  'Mandarin',
  'Portuguese',
  'Japanese',
  'Italian',
];

export const ID_TYPES: { value: IdType; label: string }[] = [
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'DRIVERS_LICENSE', label: "Driver's License" },
  { value: 'NATIONAL_ID', label: 'National ID' },
];

export const AGREEMENT_ITEMS: {
  key: keyof NonNullable<ApplicationFormData['agreements']>;
  label: string;
}[] = [
  { key: 'communityGuidelines', label: 'I accept the Community Guidelines' },
  { key: 'localBuddyAgreement', label: 'I accept the Local Buddy Agreement' },
  { key: 'terms', label: 'I accept the Terms of Service' },
  { key: 'privacy', label: 'I acknowledge the Privacy Policy' },
];

/** Lightweight per-step client validation. Returns the first error, or null. */
export function validateStep(key: StepKey, form: ApplicationFormData): string | null {
  switch (key) {
    case 'aboutYou': {
      const a = form.aboutYou ?? {};
      if ((a.displayName ?? '').trim().length < 2) return 'Enter a display name.';
      if ((a.headline ?? '').trim().length < 3) return 'Enter a short headline.';
      if ((a.about ?? '').trim().length < 20)
        return 'Tell us a bit more about yourself (20+ characters).';
      return null;
    }
    case 'hosting': {
      const h = form.hosting ?? {};
      if ((h.primaryCity ?? '').trim().length < 2) return 'Enter your primary city.';
      if (!h.languages?.length) return 'Select at least one language.';
      if (!h.categories?.length) return 'Select at least one category.';
      return null;
    }
    case 'experience': {
      const e = form.experience ?? {};
      if ((e.motivation ?? '').trim().length < 20)
        return 'Tell us why you want to host (20+ characters).';
      return null;
    }
    case 'verification': {
      const doc = form.verification?.documents?.[0];
      if (!doc?.type) return 'Choose an ID type.';
      if (!doc.front) return 'Add a photo of the front of your ID.';
      if (!doc.back) return 'Add a photo of the back of your ID.';
      return null;
    }
    case 'emergencyContact': {
      const c = form.emergencyContact ?? {};
      if ((c.name ?? '').trim().length < 2) return 'Enter a contact name.';
      if ((c.relationship ?? '').trim().length < 2) return 'Enter your relationship.';
      if ((c.phone ?? '').trim().length < 5) return 'Enter a valid phone number.';
      return null;
    }
    case 'agreements': {
      const g = form.agreements ?? {};
      if (!g.communityGuidelines || !g.localBuddyAgreement || !g.terms || !g.privacy) {
        return 'Please accept all agreements to continue.';
      }
      return null;
    }
    default:
      return null;
  }
}
