import type { ReviewRow } from './review.schema';

/** How long a traveller may revise what they wrote. */
export const EDIT_WINDOW_HOURS = 48;
/** How long after completion a review may be left at all. */
export const REVIEW_WINDOW_DAYS = 14;

export const REVIEW_TEXT_MAX_LENGTH = 3000;
export const REPLY_MAX_LENGTH = 3000;

/** Deadline for leaving a review at all, from the moment the trip completed. */
export function reviewDeadline(completedAt: number): number {
  return completedAt + REVIEW_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * Whether a review is still editable.
 *
 * The window runs from creation, not from the last edit — otherwise a traveller
 * could keep a review editable forever by touching it, and a host's reputation
 * would never settle.
 */
export function isEditable(review: ReviewRow, now: number = Date.now()): boolean {
  return now <= review.createdAt + EDIT_WINDOW_HOURS * 60 * 60 * 1000;
}

/** Milliseconds left in the edit window, floored at zero. */
export function editWindowRemaining(review: ReviewRow, now: number = Date.now()): number {
  return Math.max(0, review.createdAt + EDIT_WINDOW_HOURS * 60 * 60 * 1000 - now);
}

export interface RatingIssue {
  field: string;
  message: string;
}

const CATEGORY_FIELDS = [
  'communicationRating',
  'friendlinessRating',
  'knowledgeRating',
  'punctualityRating',
] as const;

export interface RatingInput {
  overallRating: number;
  communicationRating?: number | null;
  friendlinessRating?: number | null;
  knowledgeRating?: number | null;
  punctualityRating?: number | null;
}

/** Every rating present must be a whole number of stars from 1 to 5. */
export function validateRatings(input: RatingInput): RatingIssue[] {
  const issues: RatingIssue[] = [];
  const check = (field: string, value: number | null | undefined, required: boolean) => {
    if (value === undefined || value === null) {
      if (required) {
        issues.push({ field, message: 'A rating is required.' });
      }
      return;
    }
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      issues.push({ field, message: 'Ratings must be a whole number from 1 to 5.' });
    }
  };

  check('overallRating', input.overallRating, true);
  for (const field of CATEGORY_FIELDS) {
    check(field, input[field], false);
  }
  return issues;
}

/** A host's public reputation, derived from their visible reviews. */
export interface ReputationSummary {
  averageRating: number | null;
  totalReviews: number;
  /** Share of reviewers who said they would book again, 0–100. */
  recommendationPercentage: number | null;
  categoryAverages: {
    communication: number | null;
    friendliness: number | null;
    knowledge: number | null;
    punctuality: number | null;
  };
}

const average = (values: number[]): number | null =>
  values.length === 0
    ? null
    : Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;

/**
 * Compute a host's reputation from their reviews.
 *
 * Deliberately derived rather than stored: a denormalised score drifts the
 * moment a review is edited or hidden, and this marketplace's whole premise is
 * that a host's rating is trustworthy. Only VISIBLE reviews count; categories
 * average independently because travellers may skip any of them.
 */
export function computeReputation(reviews: ReviewRow[]): ReputationSummary {
  const visible = reviews.filter((review) => review.status === 'VISIBLE');

  const answered = visible.filter((review) => review.wouldBookAgain !== null);
  const recommended = answered.filter((review) => review.wouldBookAgain === true);

  const categoryValues = (key: (typeof CATEGORY_FIELDS)[number]): number[] =>
    visible.map((review) => review[key]).filter((value): value is number => value !== null);

  return {
    averageRating: average(visible.map((review) => review.overallRating)),
    totalReviews: visible.length,
    recommendationPercentage:
      answered.length === 0 ? null : Math.round((recommended.length / answered.length) * 100),
    categoryAverages: {
      communication: average(categoryValues('communicationRating')),
      friendliness: average(categoryValues('friendlinessRating')),
      knowledge: average(categoryValues('knowledgeRating')),
      punctuality: average(categoryValues('punctualityRating')),
    },
  };
}

export interface TextResult {
  ok: boolean;
  value: string | null;
  error?: string;
}

/**
 * Normalise optional review or reply prose. Trimming happens before the
 * emptiness check, so whitespace alone is stored as "nothing written" rather
 * than as a blank paragraph.
 */
export function normaliseText(raw: unknown, maxLength: number, required = false): TextResult {
  if (raw === undefined || raw === null) {
    return required
      ? { ok: false, value: null, error: 'Text is required.' }
      : { ok: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false, value: null, error: 'Text must be a string.' };
  }
  const value = raw.trim();
  if (value.length === 0) {
    return required
      ? { ok: false, value: null, error: 'Text cannot be empty.' }
      : { ok: true, value: null };
  }
  if (value.length > maxLength) {
    return { ok: false, value: null, error: `Text cannot exceed ${maxLength} characters.` };
  }
  return { ok: true, value };
}
