import { z } from 'zod';

/**
 * The editable surface of a host profile — schema version 1.
 *
 * Validated with Zod rather than class-validator because a host profile is a
 * form the product will keep reshaping (new social networks, new fields), and
 * one schema object is easier to evolve and to reuse for both PATCH and PUT than
 * a decorated class hierarchy. Approval- and marketplace-controlled fields
 * (`status`, `trending`, `userId`) are absent by construction.
 */
export const HOST_PROFILE_SCHEMA_VERSION = 1;

/** Max entries so a single profile cannot balloon the payload. */
export const MAX_GALLERY_IMAGES = 15;
export const MAX_LANGUAGES = 20;
export const MAX_CITIES = 20;
export const MAX_SPECIALTIES = 10;

const trimmed = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => trimmed(max).optional();
const url = () => z.string().trim().min(1).max(500);

const money = z
  .object({
    amount: z.number().int().min(0),
    currency: z.string().trim().length(3),
  })
  .nullable();

const socials = z
  .object({
    instagram: optionalText(200),
    youtube: optionalText(200),
    website: optionalText(200),
    linkedin: optionalText(200),
  })
  .strict()
  .nullable();

/**
 * Every field a host may set. PATCH validates a partial of this; PUT validates
 * the whole thing, so a full replace can never silently drop a field the client
 * forgot to send — it must send it or explicitly clear it.
 */
export const hostProfileFormSchema = z
  .object({
    displayName: trimmed(60).min(1, 'Display name is required'),
    headline: trimmed(100).min(1, 'Headline is required'),
    bio: trimmed(1000).nullable(),
    primaryCity: trimmed(80).min(1, 'City is required'),
    country: trimmed(80),
    cities: z.array(trimmed(80).min(1)).max(MAX_CITIES),
    languages: z.array(trimmed(40).min(1)).max(MAX_LANGUAGES),
    /** Category slugs; the service rewrites the join table. */
    specialties: z.array(trimmed(60).min(1)).max(MAX_SPECIALTIES),
    avatarUrl: url().nullable(),
    heroImageUrl: url(),
    galleryImages: z.array(url()).max(MAX_GALLERY_IMAGES),
    fromPrice: money,
    socials,
    yearsOfExperience: z.number().int().min(0).max(80).nullable(),
    meetingPointNotes: trimmed(300).nullable(),
  })
  .strict();

export type HostProfileForm = z.infer<typeof hostProfileFormSchema>;

/** PATCH: any subset of the same fields, validated by the same rules. */
export const hostProfilePatchSchema = hostProfileFormSchema.partial();
export type HostProfilePatch = z.infer<typeof hostProfilePatchSchema>;

export interface FormIssue {
  field: string;
  message: string;
}

function toIssues(error: z.ZodError): FormIssue[] {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || '(root)',
    message: issue.message,
  }));
}

/** Validate a partial update. Returns the offending fields rather than throwing. */
export function validateProfilePatch(input: unknown): {
  success: boolean;
  data: HostProfilePatch;
  issues: FormIssue[];
} {
  const result = hostProfilePatchSchema.safeParse(input ?? {});
  return result.success
    ? { success: true, data: result.data, issues: [] }
    : { success: false, data: {}, issues: toIssues(result.error) };
}

/** Validate a full replace. Every required field must be present. */
export function validateProfileForm(input: unknown): {
  success: boolean;
  data: HostProfileForm | null;
  issues: FormIssue[];
} {
  const result = hostProfileFormSchema.safeParse(input ?? {});
  return result.success
    ? { success: true, data: result.data, issues: [] }
    : { success: false, data: null, issues: toIssues(result.error) };
}
