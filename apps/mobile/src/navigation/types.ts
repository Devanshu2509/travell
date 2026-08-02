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
  Host: undefined;
  Home: undefined;
  Discover: undefined;
  Bookings: undefined;
  Messages: undefined;
  Profile: undefined;
};

/** Params for the booking request flow, reachable from any host profile. */
export type BookingRequestParams = {
  hostId: string;
  hostName: string;
  experienceId?: string;
};

/** Stack nested under the Home tab (feed + pushed host profile). */
export type HomeStackParamList = {
  HomeFeed: undefined;
  HostProfile: { id: string };
  BookingRequest: BookingRequestParams;
};

/** Stack nested under the Discover tab (list + pushed host profile). */
export type DiscoverStackParamList = {
  DiscoverFeed: undefined;
  HostProfile: { id: string };
  BookingRequest: BookingRequestParams;
};

/** Stack nested under the Bookings tab (traveller's own trips). */
export type BookingsStackParamList = {
  BookingsList: undefined;
  BookingDetails: { id: string };
  Payment: { bookingId: string };
  Conversation: { id: string };
  SessionVerification: { bookingId: string; purpose: 'START' | 'END' };
  Review: { bookingId: string };
};

/** Stack nested under the Messages tab (conversation list + thread). */
export type ConversationsStackParamList = {
  ConversationList: undefined;
  Conversation: { id: string };
  BookingDetails: { id: string };
};

/**
 * Stack nested under the Host tab — the dashboard and everything a host manages.
 * Shown only to approved hosts.
 */
export type HostStackParamList = {
  HostDashboard: undefined;
  HostProfileTab: undefined;
  HostExperiencesTab: undefined;
  HostExperienceEditor: { id?: string };
  HostBookingsTab: undefined;
  HostReviewsTab: undefined;
  HostSettingsTab: undefined;
  BookingDetails: { id: string };
  SessionVerification: { bookingId: string; purpose: 'START' | 'END' };
  Review: { bookingId: string };
  ConversationList: undefined;
  Conversation: { id: string };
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
  HostProfileEditor: undefined;
  HostBookingRequests: undefined;
  BookingDetails: { id: string };
  SessionVerification: { bookingId: string; purpose: 'START' | 'END' };
  Review: { bookingId: string };
};
