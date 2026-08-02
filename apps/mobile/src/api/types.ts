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

export type HostProfileStatus = 'DRAFT' | 'PUBLISHED' | 'PAUSED';

/** One unmet publish requirement, surfaced per field by the editor. */
export interface HostProfileIssue {
  field: string;
  message: string;
}

/** One item on the host's set-up checklist. */
export interface CompletenessItem {
  field: string;
  label: string;
  hint: string;
  complete: boolean;
}

export interface ProfileCompleteness {
  percentage: number;
  complete: boolean;
  items: CompletenessItem[];
  missing: CompletenessItem[];
}

/** The host's own (editable) profile, including lifecycle state. */
export interface MyHostProfile extends HostSummary {
  bio: string | null;
  cities: string[];
  galleryImages: string[];
  socials: Record<string, unknown> | null;
  yearsOfExperience: number | null;
  meetingPointNotes: string | null;
  status: HostProfileStatus;
  canPublish: boolean;
  completeness: ProfileCompleteness;
}

// ---------------- Host dashboard ----------------

export interface HostDashboard {
  profile: {
    id: string;
    displayName: string;
    status: HostProfileStatus;
    isDiscoverable: boolean;
    acceptingBookings: boolean;
    completeness: ProfileCompleteness;
  };
  bookings: {
    pendingRequests: number;
    today: number;
    upcoming: number;
    completed: number;
    cancelled: number;
  };
  upcomingSessions: {
    id: string;
    reference: string;
    status: BookingStatus;
    startsAt: string;
    endsAt: string;
    travellerName: string | null;
    groupSize: number;
  }[];
  reviews: {
    averageRating: number | null;
    totalReviews: number;
    recommendationPercentage: number | null;
    awaitingReview: number;
  };
  conversations: { active: number; total: number };
  responsiveness: {
    responseRatePercentage: number | null;
    averageResponseMinutes: number | null;
  };
  earnings: { completedGross: Money | null };
  experiences: { total: number };
}

/** A host's own example experience, including archived ones. */
export interface HostExperience extends Experience {
  sortOrder: number;
  isArchived: boolean;
  updatedAt: number;
}

export interface HostExperienceInput {
  title: string;
  shortDescription: string;
  fullDescription?: string | null;
  coverImageUrl: string;
  galleryImages: string[];
  categorySlug: string;
  city: string;
  country: string;
  durationMinutes: number;
  price: Money;
  language: string;
  maxParticipants: number;
  meetingPoint?: string | null;
  whatsIncluded: string[];
  whatToBring: string[];
  cancellationPolicy?: string | null;
  safetyInformation?: string | null;
}

/** Partial edit payload — only the fields the host changed. */
export interface UpdateHostProfileInput {
  displayName?: string;
  headline?: string;
  bio?: string;
  primaryCity?: string;
  country?: string;
  cities?: string[];
  languages?: string[];
  /** Category slugs. */
  specialties?: string[];
  fromPrice?: Money | null;
  avatarUrl?: string;
  heroImageUrl?: string;
  galleryImages?: string[];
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

// ---------------- Bookings ----------------

export type BookingStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'PAYMENT_PROCESSING'
  | 'CONFIRMED'
  | 'CHECK_IN_PENDING'
  | 'IN_PROGRESS'
  | 'CHECK_OUT_PENDING'
  | 'COMPLETED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'WITHDRAWN'
  | 'PAYMENT_EXPIRED'
  | 'CANCELLED'
  | 'NO_SHOW'
  | 'DISPUTED';

export type BookingDurationType = 'HOURLY' | 'HALF_DAY' | 'FULL_DAY' | 'CUSTOM' | 'MULTI_DAY';

export type MeetingPreference = 'HOST_SUGGESTS' | 'TRAVELLER_SUGGESTS' | 'SPECIFIC_PLACE';

/** A requested time interval. ISO-8601 instants. */
export interface BookingSlot {
  startsAt: string;
  endsAt: string;
  sequence: number;
}

export interface BookingTimelineEntry {
  type: string;
  timestamp: number;
  actor: { type: string; id: string | null };
  fromStatus: string | null;
  toStatus: string | null;
  message: string | null;
  metadata: Record<string, unknown> | null;
}

/** The other party on a booking. */
export interface BookingCounterparty {
  id: string;
  name: string | null;
  avatarUrl: string | null;
}

/** What the booking is waiting on. Computed by the backend, never re-derived. */
export type BookingNextAction =
  | 'WAITING_FOR_HOST'
  | 'PAYMENT_REQUIRED'
  | 'PAYMENT_PROCESSING'
  | 'CHAT_AVAILABLE'
  | 'WAITING_FOR_CHECKIN'
  | 'WAITING_FOR_COMPLETION'
  | 'LEAVE_REVIEW'
  | 'NONE';

export type RejectReasonCode =
  'HOST_UNAVAILABLE' | 'OUTSIDE_SERVICE_AREA' | 'NOT_A_GOOD_MATCH' | 'PERSONAL_EMERGENCY' | 'OTHER';

export interface BookingSummary {
  id: string;
  reference: string;
  status: BookingStatus;
  nextAction: BookingNextAction;
  durationType: BookingDurationType;
  startsAt: string;
  endsAt: string;
  timezone: string;
  groupSize: number;
  quotedPrice: Money | null;
  host: BookingCounterparty;
  traveller: BookingCounterparty;
  createdAt: number;
}

/** The traveller's free-form intent — evolves server-side, so all optional. */
export interface BookingRequestDetails {
  tripPurpose?: string;
  interests?: string[];
  dislikes?: string[];
  dietary?: string[];
  specialRequests?: string;
}

/** Quotable codes for a booking and everything attached to it. */
export interface BookingReferences {
  booking: string;
  payment: string | null;
  conversation: string | null;
  session: string | null;
  review: string | null;
}

export interface BookingDetail extends BookingSummary {
  experienceId: string | null;
  adults: number;
  children: number;
  infants: number;
  languages: string[];
  accessibilityNeeds: string[];
  meetingPreference: MeetingPreference;
  meetingPointNote: string | null;
  requestDetails: BookingRequestDetails;
  decisionDueAt: string;
  acceptedAt: number | null;
  hostAcceptanceNote: string | null;
  paymentDueAt: string | null;
  confirmedAt: number | null;
  rejectedAt: number | null;
  rejectReasonCode: RejectReasonCode | null;
  rejectReasonNote: string | null;
  actualStartedAt: number | null;
  actualCompletedAt: number | null;
  actualDurationMinutes: number | null;
  references: BookingReferences;
  canReview: boolean;
  reviewSubmitted: boolean;
  reviewDeadline: number | null;
  slots: BookingSlot[];
  timeline: BookingTimelineEntry[];
  /** Transitions currently available — mirrors the server state machine. */
  availableActions: BookingStatus[];
}

// ---------------- Payments ----------------

export type PaymentStatus = 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED';

export interface PaymentTimelineEntry {
  type: string;
  fromStatus: string | null;
  toStatus: string | null;
  message: string | null;
  createdAt: number;
}

export type PaymentFailureReason =
  | 'USER_CANCELLED'
  | 'PAYMENT_TIMEOUT'
  | 'GATEWAY_ERROR'
  | 'BANK_DECLINED'
  | 'INSUFFICIENT_FUNDS'
  | 'UNKNOWN';

export type PaymentMethod =
  'SIMULATED' | 'UPI' | 'CARD' | 'NET_BANKING' | 'WALLET' | 'APPLE_PAY' | 'GOOGLE_PAY';

export interface Payment {
  id: string;
  /** Human-quotable code, e.g. TRV-PAY-20260801-000001. */
  reference: string;
  bookingId: string;
  status: PaymentStatus;
  provider: string;
  method: PaymentMethod | null;
  amount: number;
  currency: string;
  expiresAt: string;
  /** Server-computed, so the countdown never trusts device time. */
  secondsRemaining: number;
  paidAt: number | null;
  failureReason: PaymentFailureReason | null;
  receiptUrl: string | null;
  createdAt: number;
  timeline: PaymentTimelineEntry[];
}

// ---------------- Conversations ----------------

export type ConversationStatus = 'ACTIVE' | 'ARCHIVED' | 'CLOSED';

export type MessageType = 'TEXT' | 'SYSTEM' | 'IMAGE' | 'LOCATION' | 'VOICE' | 'FILE';

export interface ConversationParticipant {
  id: string;
  name: string | null;
  avatarUrl: string | null;
}

export interface ConversationBookingContext {
  id: string;
  reference: string;
  status: string;
  startsAt: string;
  endsAt: string;
  quotedPrice: Money | null;
  durationMinutes: number;
}

export interface ConversationTimelineEntry {
  type: string;
  timestamp: number;
  actor: { type: string; id: string | null };
  message: string | null;
  metadata: Record<string, unknown> | null;
}

export interface Message {
  id: string;
  conversationId: string;
  /** Null for SYSTEM messages — nobody authored them. */
  senderId: string | null;
  type: MessageType;
  content: string;
  metadata: Record<string, unknown> | null;
  createdAt: number;
  editedAt: number | null;
  isEdited: boolean;
  isDeleted: boolean;
}

export interface ConversationSummary {
  id: string;
  /** Human-quotable code, e.g. TRV-CHAT-20260801-000001. */
  reference: string;
  bookingId: string;
  status: ConversationStatus;
  host: ConversationParticipant;
  traveller: ConversationParticipant;
  booking: ConversationBookingContext | null;
  lastMessage: Message | null;
  lastMessageAt: number | null;
  createdAt: number;
}

// ---------------- Reviews ----------------

export type ReviewStatus = 'VISIBLE' | 'HIDDEN' | 'REMOVED';

export interface ReviewAuthor {
  id: string;
  name: string | null;
  avatarUrl: string | null;
}

export interface ReviewReply {
  id: string;
  reply: string;
  createdAt: number;
  updatedAt: number;
}

export interface Review {
  id: string;
  reference: string;
  bookingId: string;
  hostId: string;
  traveller: ReviewAuthor;
  overallRating: number;
  communicationRating: number | null;
  friendlinessRating: number | null;
  knowledgeRating: number | null;
  punctualityRating: number | null;
  reviewText: string | null;
  wouldBookAgain: boolean | null;
  status: ReviewStatus;
  createdAt: number;
  editedAt: number | null;
  canEdit: boolean;
  editWindowEndsInMs: number;
  reply: ReviewReply | null;
}

/** A host's public reputation, computed from their visible reviews. */
export interface ReputationSummary {
  averageRating: number | null;
  totalReviews: number;
  recommendationPercentage: number | null;
  categoryAverages: {
    communication: number | null;
    friendliness: number | null;
    knowledge: number | null;
    punctuality: number | null;
  };
}

export interface HostReviews {
  summary: ReputationSummary;
  reviews: Review[];
}

export interface CreateReviewInput {
  bookingId: string;
  overallRating: number;
  communicationRating?: number;
  friendlinessRating?: number;
  knowledgeRating?: number;
  punctualityRating?: number;
  reviewText?: string;
  wouldBookAgain?: boolean;
}

export interface ConversationDetail extends ConversationSummary {
  canSendMessages: boolean;
  timeline: ConversationTimelineEntry[];
}

// ---------------- Session verification ----------------

export type VerificationPurpose = 'START' | 'END';
export type VerificationMethod = 'OTP' | 'QR' | 'NFC' | 'BLE';
export type VerificationStatus = 'ISSUED' | 'VERIFIED' | 'EXPIRED' | 'FAILED';

/**
 * The host's view of a session verification. Note there is no `code` — it is
 * delivered to the traveller and never returned by the API.
 */
export interface SessionVerification {
  id: string;
  /** Human-quotable code, shown to hosts for support. */
  reference: string;
  bookingId: string;
  purpose: VerificationPurpose;
  method: VerificationMethod;
  status: VerificationStatus;
  expiresAt: string;
  secondsRemaining: number;
  attemptCount: number;
  maxAttempts: number;
  attemptsRemaining: number;
  verifiedAt: number | null;
  createdAt: number;
}

export interface CreateBookingInput {
  hostId: string;
  experienceId?: string;
  durationType: BookingDurationType;
  slots: { startsAt: string; endsAt: string }[];
  timezone: string;
  adults: number;
  children?: number;
  infants?: number;
  languages?: string[];
  accessibilityNeeds?: string[];
  meetingPreference: MeetingPreference;
  meetingPointNote?: string;
  requestDetails?: BookingRequestDetails;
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
