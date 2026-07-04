export type OtpChannel = 'PHONE' | 'EMAIL';

export type OnboardingState = 'AUTHENTICATED' | 'PROFILE_COMPLETED' | 'ONBOARDING_COMPLETED';

export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'BANNED' | 'DEACTIVATED';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}

export interface RequestOtpResult {
  message: string;
  expiresInSeconds: number;
}

export interface VerifyOtpResult extends AuthTokens {
  isNewUser: boolean;
  user: { id: string; onboardingState: OnboardingState };
}

export interface User {
  id: string;
  phone: string | null;
  email: string | null;
  fullName: string | null;
  bio: string | null;
  city: string | null;
  country: string | null;
  dateOfBirth: string | null;
  languagesSpoken: string[] | null;
  profilePictureUrl: string | null;
  onboardingState: OnboardingState;
  status: UserStatus;
  communityGuidelinesAcceptedAt: number | null;
  hasPassword: boolean;
  deletionRequestedAt: number | null;
  createdAt: number;
}

export interface CompleteProfileInput {
  fullName: string;
  dateOfBirth: string;
  languagesSpoken: string[];
  profilePictureUrl?: string;
}

export interface Money {
  amount: number; // minor units (e.g. paise / cents)
  currency: string; // ISO-4217
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  icon: string; // Ionicons name
}

export type ExperienceStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface Experience {
  id: string;
  title: string;
  shortDescription: string;
  coverImageUrl: string;
  city: string;
  country: string;
  durationMinutes: number;
  price: Money;
  language: string;
  maxParticipants: number;
  status: ExperienceStatus;
  category: Category;
  createdAt: number;
}

export interface HomeFeed {
  featuredCategories: Category[];
  featuredExperiences: Experience[];
  recommendedExperiences: Experience[];
  nearbyExperiences: Experience[];
}

/** Full experience for the Details screen (summary fields + detail fields). */
export interface ExperienceDetail extends Experience {
  fullDescription: string | null;
  meetingPoint: string | null;
  whatsIncluded: string[];
  whatToBring: string[];
  cancellationPolicy: string | null;
  safetyInformation: string | null;
  galleryImages: string[];
}

/** Fields editable from the Profile screen. Only `fullName` is required. */
export interface UpdateProfileInput {
  fullName: string;
  bio?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  languagesSpoken?: string[];
}
