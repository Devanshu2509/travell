import type { UserRow } from './users.schema';

/** The public shape of a user returned by the API (no internal audit fields). */
export interface UserResponse {
  id: string;
  phone: string | null;
  email: string | null;
  fullName: string | null;
  dateOfBirth: string | null;
  languagesSpoken: string[] | null;
  profilePictureUrl: string | null;
  onboardingState: UserRow['onboardingState'];
  communityGuidelinesAcceptedAt: number | null;
  createdAt: number;
}

export function toUserResponse(user: UserRow): UserResponse {
  return {
    id: user.id,
    phone: user.phone,
    email: user.email,
    fullName: user.fullName,
    dateOfBirth: user.dateOfBirth,
    languagesSpoken: user.languagesSpoken,
    profilePictureUrl: user.profilePictureUrl,
    onboardingState: user.onboardingState,
    communityGuidelinesAcceptedAt: user.communityGuidelinesAcceptedAt,
    createdAt: user.createdAt,
  };
}
