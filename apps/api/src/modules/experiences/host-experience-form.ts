import { z } from 'zod';

/** A host's portfolio stays browsable — an unbounded list helps nobody. */
export const MAX_EXPERIENCES_PER_HOST = 50;
export const MAX_EXPERIENCE_IMAGES = 15;

const trimmed = (max: number) => z.string().trim().max(max);
const url = () => z.string().trim().min(1).max(500);

/**
 * An example experience as a host writes it.
 *
 * These are portfolio items, not products: nothing is booked against them, so
 * the required set is deliberately small — a title, a line of description, a
 * cover image, a category and where it happens. Everything else is detail the
 * host can fill in when they have time.
 */
export const hostExperienceSchema = z
  .object({
    title: trimmed(120).min(3, 'Give this experience a title'),
    shortDescription: trimmed(200).min(10, 'Add a short description'),
    fullDescription: trimmed(2000).nullable(),
    coverImageUrl: url(),
    galleryImages: z.array(url()).max(MAX_EXPERIENCE_IMAGES),
    /** Category slug; resolved to an id by the service. */
    categorySlug: trimmed(60).min(1, 'Choose a category'),
    city: trimmed(80).min(1, 'Where does this happen?'),
    country: trimmed(80).min(1),
    durationMinutes: z
      .number()
      .int()
      .min(15)
      .max(24 * 60),
    price: z.object({
      amount: z.number().int().min(0),
      currency: z.string().trim().length(3),
    }),
    language: trimmed(40).min(1),
    maxParticipants: z.number().int().min(1).max(50),
    meetingPoint: trimmed(300).nullable(),
    whatsIncluded: z.array(trimmed(120).min(1)).max(20),
    whatToBring: z.array(trimmed(120).min(1)).max(20),
    cancellationPolicy: trimmed(1000).nullable(),
    safetyInformation: trimmed(1000).nullable(),
  })
  .strict();

export type HostExperienceForm = z.infer<typeof hostExperienceSchema>;

export const hostExperiencePatchSchema = hostExperienceSchema.partial();
export type HostExperiencePatch = z.infer<typeof hostExperiencePatchSchema>;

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

export function validateExperienceForm(input: unknown): {
  success: boolean;
  data: HostExperienceForm | null;
  issues: FormIssue[];
} {
  const result = hostExperienceSchema.safeParse(input ?? {});
  return result.success
    ? { success: true, data: result.data, issues: [] }
    : { success: false, data: null, issues: toIssues(result.error) };
}

export function validateExperiencePatch(input: unknown): {
  success: boolean;
  data: HostExperiencePatch;
  issues: FormIssue[];
} {
  const result = hostExperiencePatchSchema.safeParse(input ?? {});
  return result.success
    ? { success: true, data: result.data, issues: [] }
    : { success: false, data: {}, issues: toIssues(result.error) };
}
