import {
  EDIT_WINDOW_HOURS,
  REVIEW_WINDOW_DAYS,
  computeReputation,
  editWindowRemaining,
  isEditable,
  normaliseText,
  reviewDeadline,
  validateRatings,
} from './review-rules';
import type { ReviewRow } from './review.schema';

const NOW = 1_700_000_000_000;
const HOUR = 60 * 60 * 1000;

function review(overrides: Partial<ReviewRow> = {}): ReviewRow {
  return {
    id: 'review-1',
    reference: 'TRV-REV-20260801-000001',
    bookingId: 'booking-1',
    hostId: 'host-1',
    travellerId: 'traveller-1',
    overallRating: 5,
    communicationRating: null,
    friendlinessRating: null,
    knowledgeRating: null,
    punctualityRating: null,
    reviewText: null,
    wouldBookAgain: null,
    status: 'VISIBLE',
    createdAt: NOW,
    updatedAt: NOW,
    editedAt: null,
    ...overrides,
  };
}

describe('review windows', () => {
  it('opens a review window of the agreed length after completion', () => {
    expect(reviewDeadline(NOW)).toBe(NOW + REVIEW_WINDOW_DAYS * 24 * HOUR);
  });

  it('allows editing inside the window', () => {
    expect(isEditable(review(), NOW + HOUR)).toBe(true);
    expect(isEditable(review(), NOW + (EDIT_WINDOW_HOURS - 1) * HOUR)).toBe(true);
  });

  it('locks the review once the window closes', () => {
    expect(isEditable(review(), NOW + (EDIT_WINDOW_HOURS + 1) * HOUR)).toBe(false);
  });

  it('measures the window from creation, so editing cannot extend it', () => {
    const edited = review({ editedAt: NOW + 40 * HOUR });
    expect(isEditable(edited, NOW + (EDIT_WINDOW_HOURS + 1) * HOUR)).toBe(false);
  });

  it('reports the remaining window, floored at zero', () => {
    expect(editWindowRemaining(review(), NOW)).toBe(EDIT_WINDOW_HOURS * HOUR);
    expect(editWindowRemaining(review(), NOW + 100 * HOUR)).toBe(0);
  });
});

describe('validateRatings', () => {
  it('accepts a whole-star overall rating', () => {
    expect(validateRatings({ overallRating: 4 })).toEqual([]);
  });

  it('accepts optional category ratings', () => {
    expect(
      validateRatings({ overallRating: 5, communicationRating: 4, punctualityRating: 3 }),
    ).toEqual([]);
  });

  it('requires an overall rating', () => {
    const issues = validateRatings({ overallRating: undefined as unknown as number });
    expect(issues[0]?.field).toBe('overallRating');
  });

  it('rejects out-of-range stars', () => {
    expect(validateRatings({ overallRating: 0 })).toHaveLength(1);
    expect(validateRatings({ overallRating: 6 })).toHaveLength(1);
    expect(validateRatings({ overallRating: 3, knowledgeRating: 9 })).toHaveLength(1);
  });

  it('rejects fractional stars', () => {
    expect(validateRatings({ overallRating: 4.5 })).toHaveLength(1);
  });

  it('treats a null category as simply unanswered', () => {
    expect(validateRatings({ overallRating: 4, friendlinessRating: null })).toEqual([]);
  });
});

describe('computeReputation', () => {
  it('reports nothing for a host with no reviews', () => {
    expect(computeReputation([])).toEqual({
      averageRating: null,
      totalReviews: 0,
      recommendationPercentage: null,
      categoryAverages: {
        communication: null,
        friendliness: null,
        knowledge: null,
        punctuality: null,
      },
    });
  });

  it('averages the overall rating to one decimal place', () => {
    const summary = computeReputation([
      review({ overallRating: 5 }),
      review({ overallRating: 4 }),
      review({ overallRating: 4 }),
    ]);
    expect(summary.averageRating).toBe(4.3);
    expect(summary.totalReviews).toBe(3);
  });

  it('excludes hidden and removed reviews from reputation', () => {
    const summary = computeReputation([
      review({ overallRating: 5 }),
      review({ overallRating: 1, status: 'HIDDEN' }),
      review({ overallRating: 1, status: 'REMOVED' }),
    ]);
    expect(summary.averageRating).toBe(5);
    expect(summary.totalReviews).toBe(1);
  });

  it('computes the recommendation percentage from those who answered', () => {
    const summary = computeReputation([
      review({ wouldBookAgain: true }),
      review({ wouldBookAgain: true }),
      review({ wouldBookAgain: false }),
      // Unanswered must not count against the host.
      review({ wouldBookAgain: null }),
    ]);
    expect(summary.recommendationPercentage).toBe(67);
  });

  it('has no recommendation percentage when nobody answered', () => {
    const summary = computeReputation([review({ wouldBookAgain: null })]);
    expect(summary.recommendationPercentage).toBeNull();
  });

  it('averages each category independently over the reviews that answered it', () => {
    const summary = computeReputation([
      review({ communicationRating: 5, knowledgeRating: 4 }),
      review({ communicationRating: 3 }),
    ]);
    expect(summary.categoryAverages.communication).toBe(4);
    expect(summary.categoryAverages.knowledge).toBe(4);
    expect(summary.categoryAverages.friendliness).toBeNull();
  });
});

describe('normaliseText', () => {
  it('trims surrounding whitespace', () => {
    expect(normaliseText('  great host  ', 3000).value).toBe('great host');
  });

  it('treats blank optional text as nothing written', () => {
    expect(normaliseText('   ', 3000)).toEqual({ ok: true, value: null });
    expect(normaliseText(undefined, 3000)).toEqual({ ok: true, value: null });
  });

  it('rejects blank text when it is required', () => {
    expect(normaliseText('   ', 3000, true).ok).toBe(false);
    expect(normaliseText(undefined, 3000, true).ok).toBe(false);
  });

  it('rejects text beyond the limit', () => {
    expect(normaliseText('x'.repeat(3001), 3000).ok).toBe(false);
    expect(normaliseText('x'.repeat(3000), 3000).ok).toBe(true);
  });

  it('rejects non-string input', () => {
    expect(normaliseText(42, 3000).ok).toBe(false);
  });
});
