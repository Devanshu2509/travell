import {
  toCategoryResponse,
  toExperienceDetailResponse,
  toExperienceResponse,
} from './experience-response';
import type { CategoryRow, ExperienceRow } from './experiences.schema';

const category: CategoryRow = {
  id: 'cat-1',
  slug: 'food-walks',
  name: 'Food Walks',
  icon: 'restaurant-outline',
  sortOrder: 1,
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
};

const experience: ExperienceRow = {
  id: 'exp-1',
  hostId: 'host-1',
  title: 'Old Delhi Street Food Walk',
  shortDescription: 'Taste your way through Chandni Chowk.',
  coverImageUrl: 'https://example.com/cover.jpg',
  categoryId: 'cat-1',
  city: 'Delhi',
  country: 'India',
  durationMinutes: 180,
  priceAmount: 150000,
  priceCurrency: 'INR',
  language: 'English',
  maxParticipants: 8,
  status: 'PUBLISHED',
  featured: true,
  sortOrder: 0,
  fullDescription: 'A long, evocative description.',
  meetingPoint: 'Chandni Chowk Metro Gate 2',
  whatsIncluded: ['Guide', 'Tastings'],
  whatToBring: ['Comfortable shoes'],
  cancellationPolicy: 'Free cancellation up to 24 hours.',
  safetyInformation: 'Suitable for all ages.',
  galleryImages: ['https://example.com/1.jpg', 'https://example.com/2.jpg'],
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
  deletedAt: null,
};

describe('experience response mappers', () => {
  it('maps a category to its public shape', () => {
    expect(toCategoryResponse(category)).toEqual({
      id: 'cat-1',
      slug: 'food-walks',
      name: 'Food Walks',
      icon: 'restaurant-outline',
    });
  });

  it('nests price as minor units + currency and embeds the category', () => {
    const result = toExperienceResponse(experience, category);

    expect(result.price).toEqual({ amount: 150000, currency: 'INR' });
    expect(result.durationMinutes).toBe(180);
    expect(result.category.slug).toBe('food-walks');
    expect(result.status).toBe('PUBLISHED');
  });

  it('does not leak internal audit fields (updatedAt/categoryId)', () => {
    const result = toExperienceResponse(experience, category);

    expect(result).not.toHaveProperty('updatedAt');
    expect(result).not.toHaveProperty('categoryId');
  });

  it('includes the detail fields in the detail response', () => {
    const result = toExperienceDetailResponse(experience, category);

    expect(result.meetingPoint).toBe('Chandni Chowk Metro Gate 2');
    expect(result.whatsIncluded).toEqual(['Guide', 'Tastings']);
    expect(result.galleryImages).toHaveLength(2);
    expect(result.category.slug).toBe('food-walks');
  });

  it('coalesces null array detail fields to empty arrays', () => {
    const result = toExperienceDetailResponse(
      { ...experience, whatsIncluded: null, whatToBring: null, galleryImages: null },
      category,
    );

    expect(result.whatsIncluded).toEqual([]);
    expect(result.whatToBring).toEqual([]);
    expect(result.galleryImages).toEqual([]);
  });
});
