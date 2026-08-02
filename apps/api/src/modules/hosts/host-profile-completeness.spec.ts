import { computeCompleteness } from './host-profile-completeness';
import type { HostProfileRow } from './host-profile.schema';

const NOW = 1_700_000_000_000;

/** A profile with every checklist item satisfied. */
function profile(overrides: Partial<HostProfileRow> = {}): HostProfileRow {
  return {
    id: 'host-1',
    userId: 'user-1',
    displayName: 'Priya Sharma',
    headline: 'Old Delhi food & heritage',
    bio: 'Born and raised in Chandni Chowk, I show travellers the Delhi I grew up in.',
    primaryCity: 'Delhi',
    country: 'India',
    cities: ['Delhi'],
    languages: ['English', 'Hindi'],
    avatarUrl: 'https://example.com/avatar.jpg',
    heroImageUrl: 'https://example.com/hero.jpg',
    galleryImages: ['https://example.com/1.jpg'],
    fromPriceAmount: 90000,
    fromPriceCurrency: 'INR',
    trending: false,
    status: 'DRAFT',
    socials: null,
    yearsOfExperience: null,
    meetingPointNotes: null,
    createdAt: NOW,
    updatedAt: NOW,
    deletedAt: null,
    ...overrides,
  };
}

const FULL = { specialtyCount: 1, experienceCount: 1 };

describe('computeCompleteness', () => {
  it('reports 100% for a fully set-up profile', () => {
    const result = computeCompleteness(profile(), FULL);
    expect(result.percentage).toBe(100);
    expect(result.complete).toBe(true);
    expect(result.missing).toEqual([]);
  });

  it('flags a missing profile photo', () => {
    const result = computeCompleteness(profile({ avatarUrl: null }), FULL);
    expect(result.complete).toBe(false);
    expect(result.missing.map((item) => item.field)).toEqual(['avatarUrl']);
  });

  it('flags an empty gallery', () => {
    const result = computeCompleteness(profile({ galleryImages: [] }), FULL);
    expect(result.missing.map((item) => item.field)).toEqual(['galleryImages']);
  });

  it('flags missing pricing', () => {
    const result = computeCompleteness(
      profile({ fromPriceAmount: null, fromPriceCurrency: null }),
      FULL,
    );
    expect(result.missing.map((item) => item.field)).toEqual(['pricing']);
  });

  it('flags a bio that is too short to be useful', () => {
    const result = computeCompleteness(profile({ bio: 'Hi there.' }), FULL);
    expect(result.missing.map((item) => item.field)).toEqual(['bio']);
  });

  it('flags no specialties', () => {
    const result = computeCompleteness(profile(), { specialtyCount: 0, experienceCount: 1 });
    expect(result.missing.map((item) => item.field)).toEqual(['specialties']);
  });

  it('flags no example experiences', () => {
    const result = computeCompleteness(profile(), { specialtyCount: 1, experienceCount: 0 });
    expect(result.missing.map((item) => item.field)).toEqual(['experiences']);
  });

  it('treats whitespace-only text as missing', () => {
    const result = computeCompleteness(profile({ headline: '   ' }), FULL);
    expect(result.missing.map((item) => item.field)).toEqual(['headline']);
  });

  it('reports a partial percentage rather than a boolean', () => {
    const result = computeCompleteness(profile({ avatarUrl: null, galleryImages: [], bio: null }), {
      specialtyCount: 0,
      experienceCount: 0,
    });
    expect(result.complete).toBe(false);
    expect(result.percentage).toBeGreaterThan(0);
    expect(result.percentage).toBeLessThan(100);
    expect(result.missing).toHaveLength(5);
  });

  it('gives every item an actionable hint', () => {
    const result = computeCompleteness(profile({ avatarUrl: null }), FULL);
    expect(result.missing[0]?.hint.length).toBeGreaterThan(0);
    expect(result.items.every((item) => item.label.length > 0)).toBe(true);
  });
});
