import type { UserRow } from './users.schema';

/** The public shape of a user returned by the API (no internal audit fields). */
export interface UserResponse {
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
  onboardingState: UserRow['onboardingState'];
  status: UserRow['status'];
  hostStatus: UserRow['hostStatus'];
  communityGuidelinesAcceptedAt: number | null;
  hasPassword: boolean;
  deletionRequestedAt: number | null;
  createdAt: number;
}

export function toUserResponse(user: UserRow): UserResponse {
  return {
    id: user.id,
    phone: user.phone,
    email: user.email,
    fullName: user.fullName,
    bio: user.bio,
    city: user.city,
    country: user.country,
    dateOfBirth: user.dateOfBirth,
    languagesSpoken: user.languagesSpoken,
    profilePictureUrl: user.profilePictureUrl,
    onboardingState: user.onboardingState,
    status: user.status,
    hostStatus: user.hostStatus,
    communityGuidelinesAcceptedAt: user.communityGuidelinesAcceptedAt,
    hasPassword: user.passwordHash !== null,
    deletionRequestedAt: user.deletionRequestedAt,
    createdAt: user.createdAt,
  };
}
