export type OtpChannel = 'PHONE' | 'EMAIL';

export type OnboardingState = 'AUTHENTICATED' | 'PROFILE_COMPLETED' | 'ONBOARDING_COMPLETED';

export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'BANNED' | 'DEACTIVATED';

export type HostStatus = 'NONE' | 'APPROVED' | 'SUSPENDED';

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
  hostStatus: HostStatus;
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

/** A host card for the Home rails and Discover list (the host is the hero). */
export interface HostSummary {
  id: string;
  displayName: string;
  headline: string;
  avatarUrl: string | null;
  heroImageUrl: string;
  primaryCity: string;
  country: string;
  languages: string[];
  specialties: Category[];
  fromPrice: Money | null;
  trending: boolean;
  createdAt: number;
}

/** Full host profile (summary + rich sections + example experiences). */
export interface HostProfile extends HostSummary {
  bio: string | null;
  cities: string[];
  galleryImages: string[];
  /** The host's example activities (portfolio items), not bookable products. */
  exampleExperiences: Experience[];
}

/** The Home feed payload: host-first rails plus the specialty chips. */
export interface HomeFeed {
  specialties: Category[];
  trendingHosts: HostSummary[];
  recentlyJoinedHosts: HostSummary[];
  recommendedHosts: HostSummary[];
  nearbyHosts: HostSummary[];
}

/** The Discover screen payload: all specialties + every published host. */
export interface DiscoverData {
  specialties: Category[];
  hosts: HostSummary[];
}

// ---------------- Local Buddy application ----------------

export type HostApplicationStatus =
  | 'NOT_STARTED'
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'REJECTED';

export type IdType = 'PASSPORT' | 'DRIVERS_LICENSE' | 'NATIONAL_ID';

/** A flexible verification document (structure supports new types over time). */
export interface VerificationDocument {
  type?: IdType;
  front?: string;
  back?: string;
  status?: string;
}

/** Draft-friendly: every field is optional until submit. */
export interface ApplicationFormData {
  aboutYou?: { displayName?: string; headline?: string; about?: string };
  hosting?: { primaryCity?: string; areas?: string[]; languages?: string[]; categories?: string[] };
  experience?: { motivation?: string; previousHosting?: string; guestsHosted?: number };
  verification?: { documents?: VerificationDocument[] };
  emergencyContact?: { name?: string; relationship?: string; phone?: string };
  socials?: { instagram?: string; youtube?: string; website?: string; linkedin?: string };
  agreements?: {
    communityGuidelines?: boolean;
    localBuddyAgreement?: boolean;
    terms?: boolean;
    privacy?: boolean;
  };
}

export interface ApplicationTimelineEntry {
  type: string;
  fromStatus: string | null;
  toStatus: string | null;
  message: string | null;
  createdAt: number;
}

export interface HostApplication {
  status: HostApplicationStatus;
  formSchemaVersion: number;
  formData: ApplicationFormData;
  currentStep: string | null;
  completedSteps: string[];
  submittedAt: number | null;
  reviewedAt: number | null;
  reviewComment: string | null;
  decisionReason: string | null;
  resubmissionCount: number;
  canEdit: boolean;
  timeline: ApplicationTimelineEntry[];
}

export interface SaveStepInput {
  section?: keyof ApplicationFormData;
  data?: Record<string, unknown>;
  currentStep?: string;
  completedSteps?: string[];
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
