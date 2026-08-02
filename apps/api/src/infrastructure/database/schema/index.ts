/**
 * Drizzle schema barrel.
 *
 * Aggregates the per-domain table definitions into a single typed `schema`
 * object handed to Drizzle, and is the entry point drizzle-kit reads to generate
 * migrations. Each domain owns its own table definitions; they are only composed
 * here.
 */
export * from '../../../modules/users/users.schema';
export * from '../../../modules/identity/identity.schema';
export * from '../../../modules/hosts/host-profile.schema';
export * from '../../../modules/hosts/host-specialty.schema';
export * from '../../../modules/experiences/experiences.schema';
export * from '../../../modules/hosting/host-application.schema';
export * from '../../../modules/bookings/booking.schema';
export * from '../../../modules/payments/payment.schema';
export * from '../../../modules/conversations/conversation.schema';
export * from '../../../modules/session-verification/session-verification.schema';
export * from '../../../modules/trust/review.schema';
export * from '../../../modules/administration/admin.schema';

import { bookingEvents, bookingSlots, bookings } from '../../../modules/bookings/booking.schema';
import {
  conversationEvents,
  conversations,
  messages,
} from '../../../modules/conversations/conversation.schema';
import { paymentEvents, payments } from '../../../modules/payments/payment.schema';
import { sessionVerifications } from '../../../modules/session-verification/session-verification.schema';
import { reviewEvents, reviewReplies, reviews } from '../../../modules/trust/review.schema';
import { categories, experiences } from '../../../modules/experiences/experiences.schema';
import { hostProfileEvents, hostProfiles } from '../../../modules/hosts/host-profile.schema';
import { adminRefreshTokens, admins } from '../../../modules/administration/admin.schema';
import { hostSpecialties } from '../../../modules/hosts/host-specialty.schema';
import {
  hostApplicationEvents,
  hostApplications,
} from '../../../modules/hosting/host-application.schema';
import { otpCodes, refreshTokens } from '../../../modules/identity/identity.schema';
import { users } from '../../../modules/users/users.schema';

export const schema = {
  users,
  otpCodes,
  refreshTokens,
  hostProfiles,
  hostProfileEvents,
  hostSpecialties,
  categories,
  experiences,
  hostApplications,
  hostApplicationEvents,
  bookings,
  bookingSlots,
  bookingEvents,
  payments,
  paymentEvents,
  conversations,
  messages,
  conversationEvents,
  sessionVerifications,
  reviews,
  reviewReplies,
  reviewEvents,
  admins,
  adminRefreshTokens,
};
