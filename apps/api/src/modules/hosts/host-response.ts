import type { CategoryResponse, ExperienceResponse } from '../experiences/experience-response';
import type { HostProfileRow } from './host-profile.schema';

/** Host card shape for the Home rails and Discover list (the host is the hero). */
export interface HostSummaryResponse {
  id: string;
  displayName: string;
  headline: string;
  avatarUrl: string | null;
  heroImageUrl: string;
  primaryCity: string;
  country: string;
  languages: string[];
  specialties: CategoryResponse[];
  fromPrice: { amount: number; currency: string } | null;
  trending: boolean;
  createdAt: number;
}

/** Full host profile for the Host Profile screen (summary + rich sections). */
export interface HostProfileResponse extends HostSummaryResponse {
  bio: string | null;
  cities: string[];
  galleryImages: string[];
  /** Portfolio: example experiences this host has run (not bookable products). */
  exampleExperiences: ExperienceResponse[];
}

/** The Home feed — host-first rails plus the specialty chips. */
export interface HostHomeFeedResponse {
  specialties: CategoryResponse[];
  trendingHosts: HostSummaryResponse[];
  recentlyJoinedHosts: HostSummaryResponse[];
  recommendedHosts: HostSummaryResponse[];
  nearbyHosts: HostSummaryResponse[];
}

/** The Discover screen — all specialties + every published host. */
export interface HostDiscoverResponse {
  specialties: CategoryResponse[];
  hosts: HostSummaryResponse[];
}

export function toHostSummaryResponse(
  row: HostProfileRow,
  specialties: CategoryResponse[],
): HostSummaryResponse {
  return {
    id: row.id,
    displayName: row.displayName,
    headline: row.headline,
    avatarUrl: row.avatarUrl,
    heroImageUrl: row.heroImageUrl,
    primaryCity: row.primaryCity,
    country: row.country,
    languages: row.languages ?? [],
    specialties,
    fromPrice:
      row.fromPriceAmount !== null && row.fromPriceCurrency !== null
        ? { amount: row.fromPriceAmount, currency: row.fromPriceCurrency }
        : null,
    trending: row.trending,
    createdAt: row.createdAt,
  };
}

export function toHostProfileResponse(
  row: HostProfileRow,
  specialties: CategoryResponse[],
  exampleExperiences: ExperienceResponse[],
): HostProfileResponse {
  return {
    ...toHostSummaryResponse(row, specialties),
    bio: row.bio,
    cities: row.cities ?? [],
    galleryImages: row.galleryImages ?? [],
    exampleExperiences,
  };
}
