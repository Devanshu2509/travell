import { z } from 'zod';

/**
 * The Host application form — schema version 1.
 *
 * Answers are stored as JSON keyed by these section names. This schema is the
 * server-authoritative definition used to validate a submission; autosave stores
 * partial data without validation. Adding/removing questions = a new schema
 * version here, no database migration.
 */
export const APPLICATION_SCHEMA_VERSION = 1;

/** Ordered content sections (excludes UI-only Welcome/Review steps). */
export const APPLICATION_SECTIONS = [
  'aboutYou',
  'hosting',
  'experience',
  'verification',
  'emergencyContact',
  'socials',
  'agreements',
] as const;

export type ApplicationSection = (typeof APPLICATION_SECTIONS)[number];

const aboutYou = z.object({
  displayName: z.string().trim().min(2).max(60),
  headline: z.string().trim().min(3).max(100),
  about: z.string().trim().min(20).max(1000),
});

const hosting = z.object({
  primaryCity: z.string().trim().min(2).max(80),
  areas: z.array(z.string().trim().min(1)).default([]),
  languages: z.array(z.string().trim().min(1)).min(1, 'Select at least one language'),
  categories: z.array(z.string().trim().min(1)).min(1, 'Select at least one category'),
});

const experience = z.object({
  motivation: z.string().trim().min(20).max(1000),
  previousHosting: z.string().trim().max(1000).optional(),
  guestsHosted: z.coerce.number().int().min(0).max(100000).optional(),
});

/**
 * Verification is a flexible list of documents so new document types can be
 * added later without a schema/DB change. `status` tracks the per-document
 * review state (e.g. PENDING) and is set by the client on upload.
 */
const verificationDocument = z.object({
  type: z.enum(['PASSPORT', 'DRIVERS_LICENSE', 'NATIONAL_ID']),
  front: z.string().trim().min(1, 'Front image is required'),
  back: z.string().trim().min(1, 'Back image is required'),
  status: z.string().trim().optional(),
});

const verification = z.object({
  documents: z.array(verificationDocument).min(1, 'At least one ID document is required'),
});

const emergencyContact = z.object({
  name: z.string().trim().min(2).max(80),
  relationship: z.string().trim().min(2).max(60),
  phone: z.string().trim().min(5).max(30),
});

const socials = z
  .object({
    instagram: z.string().trim().max(200).optional(),
    youtube: z.string().trim().max(200).optional(),
    website: z.string().trim().max(200).optional(),
    linkedin: z.string().trim().max(200).optional(),
  })
  .optional();

const agreements = z.object({
  communityGuidelines: z.literal(true),
  localBuddyAgreement: z.literal(true),
  terms: z.literal(true),
  privacy: z.literal(true),
});

/** Full application, validated on submit. `socials` is the only optional section. */
export const applicationFormSchema = z.object({
  aboutYou,
  hosting,
  experience,
  verification,
  emergencyContact,
  socials,
  agreements,
});

export type ApplicationForm = z.infer<typeof applicationFormSchema>;

export interface ValidationIssue {
  section: string;
  path: string;
  message: string;
}

/** Validate a full submission. Returns the offending sections/fields, if any. */
export function validateApplication(formData: unknown): {
  success: boolean;
  issues: ValidationIssue[];
} {
  const result = applicationFormSchema.safeParse(formData);
  if (result.success) {
    return { success: true, issues: [] };
  }
  const issues = result.error.issues.map((issue) => ({
    section: String(issue.path[0] ?? ''),
    path: issue.path.join('.'),
    message: issue.message,
  }));
  return { success: false, issues };
}
