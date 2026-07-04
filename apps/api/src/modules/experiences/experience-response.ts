import type { CategoryRow, ExperienceRow } from './experiences.schema';

/** Public category shape (drives the Home category chips). */
export interface CategoryResponse {
  id: string;
  slug: string;
  name: string;
  icon: string;
}

/** Public experience shape used by the Home feed cards. */
export interface ExperienceResponse {
  id: string;
  title: string;
  shortDescription: string;
  coverImageUrl: string;
  city: string;
  country: string;
  durationMinutes: number;
  price: { amount: number; currency: string };
  language: string;
  maxParticipants: number;
  status: ExperienceRow['status'];
  category: CategoryResponse;
  createdAt: number;
}

export interface HomeFeedResponse {
  featuredCategories: CategoryResponse[];
  featuredExperiences: ExperienceResponse[];
  recommendedExperiences: ExperienceResponse[];
  nearbyExperiences: ExperienceResponse[];
}

/** The full experience shown on the Experience Details screen. */
export interface ExperienceDetailResponse extends ExperienceResponse {
  fullDescription: string | null;
  meetingPoint: string | null;
  whatsIncluded: string[];
  whatToBring: string[];
  cancellationPolicy: string | null;
  safetyInformation: string | null;
  galleryImages: string[];
}

export function toCategoryResponse(row: CategoryRow): CategoryResponse {
  return { id: row.id, slug: row.slug, name: row.name, icon: row.icon };
}

export function toExperienceResponse(
  row: ExperienceRow,
  category: CategoryRow,
): ExperienceResponse {
  return {
    id: row.id,
    title: row.title,
    shortDescription: row.shortDescription,
    coverImageUrl: row.coverImageUrl,
    city: row.city,
    country: row.country,
    durationMinutes: row.durationMinutes,
    price: { amount: row.priceAmount, currency: row.priceCurrency },
    language: row.language,
    maxParticipants: row.maxParticipants,
    status: row.status,
    category: toCategoryResponse(category),
    createdAt: row.createdAt,
  };
}

export function toExperienceDetailResponse(
  row: ExperienceRow,
  category: CategoryRow,
): ExperienceDetailResponse {
  return {
    ...toExperienceResponse(row, category),
    fullDescription: row.fullDescription,
    meetingPoint: row.meetingPoint,
    whatsIncluded: row.whatsIncluded ?? [],
    whatToBring: row.whatToBring ?? [],
    cancellationPolicy: row.cancellationPolicy,
    safetyInformation: row.safetyInformation,
    galleryImages: row.galleryImages ?? [],
  };
}
