import { z } from 'zod';

/**
 * The traveller's free-form intent — schema version 1.
 *
 * Stored as jsonb in `bookings.request_details` and validated here rather than
 * by a typed column, because this questionnaire will change often and must
 * evolve without a migration. Adding or removing a question = a new schema
 * version, exactly as with the host application form.
 *
 * Anything the system must query, price or validate on (dates, group size,
 * languages) is a typed column instead — see `booking.schema.ts`.
 */
export const REQUEST_SCHEMA_VERSION = 1;

const optionalText = (max: number) => z.string().trim().max(max).optional();
const tagList = (max: number, maxLength = 60) =>
  z.array(z.string().trim().min(1).max(maxLength)).max(max).optional();

export const bookingRequestDetailsSchema = z
  .object({
    /** Why they're travelling: leisure, business, solo, honeymoon, family… */
    tripPurpose: optionalText(80),
    /** "hidden cafes", "local food", "photography spots" */
    interests: tagList(15),
    /** "I dislike crowded places." */
    dislikes: tagList(15),
    dietary: tagList(10),
    /** Catch-all note to the host. */
    specialRequests: optionalText(1000),
  })
  .strict();

export type BookingRequestDetails = z.infer<typeof bookingRequestDetailsSchema>;

export interface RequestDetailsIssue {
  path: string;
  message: string;
}

/**
 * Validate the intent payload. Returns the offending fields rather than
 * throwing, so the caller can raise the project's standard error envelope.
 */
export function validateRequestDetails(input: unknown): {
  success: boolean;
  data: BookingRequestDetails;
  issues: RequestDetailsIssue[];
} {
  const result = bookingRequestDetailsSchema.safeParse(input ?? {});
  if (result.success) {
    return { success: true, data: result.data, issues: [] };
  }
  return {
    success: false,
    data: {},
    issues: result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  };
}
