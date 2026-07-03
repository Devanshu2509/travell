export type OtpChannel = 'PHONE' | 'EMAIL';

export type OnboardingState = 'AUTHENTICATED' | 'PROFILE_COMPLETED' | 'ONBOARDING_COMPLETED';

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

/** Fields editable from the Profile screen. Only `fullName` is required. */
export interface UpdateProfileInput {
  fullName: string;
  bio?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  languagesSpoken?: string[];
}
