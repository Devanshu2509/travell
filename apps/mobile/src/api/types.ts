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
  dateOfBirth: string | null;
  languagesSpoken: string[] | null;
  profilePictureUrl: string | null;
  onboardingState: OnboardingState;
  communityGuidelinesAcceptedAt: number | null;
  createdAt: number;
}

export interface CompleteProfileInput {
  fullName: string;
  dateOfBirth: string;
  languagesSpoken: string[];
  profilePictureUrl?: string;
}
