import type { OtpChannel } from '../api/types';

/** Top-level stack: auth + onboarding flow, then the app shell. */
export type RootStackParamList = {
  Welcome: undefined;
  PhoneAuth: undefined;
  EmailAuth: undefined;
  PasswordLogin: { email: string };
  OtpVerify: { channel: OtpChannel; identifier: string };
  CompleteProfile: undefined;
  CommunityGuidelines: undefined;
  MainTabs: undefined;
};

/** The bottom-tab app shell shown after onboarding completes. */
export type AppTabParamList = {
  Home: undefined;
  Discover: undefined;
  Bookings: undefined;
  Messages: undefined;
  Profile: undefined;
};

/** Stack nested under the Home tab (feed + pushed host profile). */
export type HomeStackParamList = {
  HomeFeed: undefined;
  HostProfile: { id: string };
};

/** Stack nested under the Discover tab (list + pushed host profile). */
export type DiscoverStackParamList = {
  DiscoverFeed: undefined;
  HostProfile: { id: string };
};

/** Stack nested under the Profile tab (entry point for future profile features). */
export type ProfileStackParamList = {
  ProfileHome: undefined;
  EditProfile: undefined;
  Settings: undefined;
  ChangeEmail: undefined;
  ChangePhone: undefined;
  ChangePassword: undefined;
  DeleteAccount: undefined;
  InfoPlaceholder: { title: string; description: string };
  LocalBuddyHub: undefined;
  LocalBuddyApplication: undefined;
};
