import { bigint, date, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { v7 as uuidv7 } from 'uuid';

export const onboardingStateEnum = pgEnum('onboarding_state', [
  'AUTHENTICATED',
  'PROFILE_COMPLETED',
  'ONBOARDING_COMPLETED',
]);

/**
 * Account-level status, separate from onboarding progress. ACTIVE is the normal
 * state; the others support moderation / self-service down the line. Persisted
 * only for now — no gating logic is wired up yet.
 */
export const userStatusEnum = pgEnum('user_status', [
  'ACTIVE',
  'SUSPENDED',
  'BANNED',
  'DEACTIVATED',
]);

/**
 * The user's status as a host. `NONE` = not a host; `APPROVED` is set when a
 * host application is approved; `SUSPENDED` covers future host offboarding.
 * Lets authorization check the user directly instead of querying
 * host_applications on every request.
 */
export const hostStatusEnum = pgEnum('host_status', ['NONE', 'APPROVED', 'SUSPENDED']);

/**
 * The user aggregate root. A user authenticates with EITHER a phone OR an email
 * during onboarding; the unused contact stays null until added later (deferred).
 * Timestamps are epoch-millisecond integers per project convention; `date_of_birth`
 * is a calendar date. `deleted_at` supports soft deletion (unused this milestone).
 */
export const users = pgTable('users', {
  id: uuid('id')
    .primaryKey()
    .$defaultFn(() => uuidv7()),

  phone: text('phone').unique(),
  email: text('email').unique(),
  phoneVerifiedAt: bigint('phone_verified_at', { mode: 'number' }),
  emailVerifiedAt: bigint('email_verified_at', { mode: 'number' }),
  passwordHash: text('password_hash'),

  fullName: text('full_name'),
  bio: text('bio'),
  city: text('city'),
  country: text('country'),
  dateOfBirth: date('date_of_birth', { mode: 'string' }),
  languagesSpoken: text('languages_spoken').array(),
  profilePictureUrl: text('profile_picture_url'),

  onboardingState: onboardingStateEnum('onboarding_state').notNull().default('AUTHENTICATED'),
  status: userStatusEnum('status').notNull().default('ACTIVE'),
  hostStatus: hostStatusEnum('host_status').notNull().default('NONE'),
  communityGuidelinesAcceptedAt: bigint('community_guidelines_accepted_at', { mode: 'number' }),
  deletionRequestedAt: bigint('deletion_requested_at', { mode: 'number' }),

  createdAt: bigint('created_at', { mode: 'number' })
    .notNull()
    .$defaultFn(() => Date.now()),
  updatedAt: bigint('updated_at', { mode: 'number' })
    .notNull()
    .$defaultFn(() => Date.now())
    .$onUpdateFn(() => Date.now()),
  deletedAt: bigint('deleted_at', { mode: 'number' }),
});

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
