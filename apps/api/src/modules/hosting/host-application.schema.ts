import { bigint, index, integer, jsonb, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { v7 as uuidv7 } from 'uuid';

import { admins } from '../administration/admin.schema';
import { users } from '../users/users.schema';

/**
 * Host application lifecycle. `NOT_STARTED` is virtual (no row exists) —
 * it is not a persisted enum value. A draft is created lazily when the user
 * starts the application.
 */
export const hostApplicationStatusEnum = pgEnum('host_application_status', [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'CHANGES_REQUESTED',
  'APPROVED',
  'REJECTED',
]);

/**
 * A traveler's application to become a host.
 *
 * Answers live in `form_data` (jsonb) keyed by section so questions can change
 * over time without migrations; `form_schema_version` records which question set
 * was filled. Everything else is workflow metadata as real columns (queryable by
 * reviewers). One application per user.
 */
export const hostApplications = pgTable(
  'host_applications',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id),

    status: hostApplicationStatusEnum('status').notNull().default('DRAFT'),
    formSchemaVersion: integer('form_schema_version').notNull().default(1),
    // Section-keyed answers, e.g. { aboutYou: {...}, hosting: {...}, ... }.
    formData: jsonb('form_data').notNull().default({}),
    // Step navigation state for resume + progress.
    currentStep: text('current_step'),
    completedSteps: jsonb('completed_steps').$type<string[]>().notNull().default([]),

    // --- Review metadata ---
    submittedAt: bigint('submitted_at', { mode: 'number' }),
    reviewStartedAt: bigint('review_started_at', { mode: 'number' }),
    reviewedAt: bigint('reviewed_at', { mode: 'number' }),
    reviewedBy: uuid('reviewed_by').references(() => users.id),
    assignedTo: uuid('assigned_to').references(() => users.id),
    /**
     * Reviewer identity for the admin panel.
     *
     * Separate columns rather than repointing the originals: reviewing used to
     * be a user action and those rows are real history. An operator is a
     * different kind of principal living in a different table, so it gets its
     * own foreign key and the database keeps guaranteeing both point at
     * something that exists.
     */
    reviewedByAdminId: uuid('reviewed_by_admin_id').references(() => admins.id),
    assignedToAdminId: uuid('assigned_to_admin_id').references(() => admins.id),
    // Shown to the applicant when changes are requested.
    reviewComment: text('review_comment'),
    // Reason attached to an approve/reject decision.
    decisionReason: text('decision_reason'),
    resubmissionCount: integer('resubmission_count').notNull().default(0),

    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now())
      .$onUpdateFn(() => Date.now()),
    deletedAt: bigint('deleted_at', { mode: 'number' }),
  },
  (table) => [index('host_applications_status_idx').on(table.status)],
);

/**
 * Append-only audit trail powering the applicant's timeline and (later) the Ops
 * review dashboards. Written only on meaningful transitions — never on autosave.
 */
export const hostApplicationEvents = pgTable(
  'host_application_events',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => hostApplications.id),
    type: text('type').notNull(), // STARTED | SUBMITTED | REVIEW_STARTED | CHANGES_REQUESTED | RESUBMITTED | APPROVED | REJECTED
    actorType: text('actor_type').notNull(), // USER | ADMIN | SYSTEM
    actorId: uuid('actor_id'),
    fromStatus: text('from_status'),
    toStatus: text('to_status'),
    message: text('message'),
    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (table) => [index('host_application_events_application_idx').on(table.applicationId)],
);

export type HostApplicationRow = typeof hostApplications.$inferSelect;
export type NewHostApplicationRow = typeof hostApplications.$inferInsert;
export type HostApplicationEventRow = typeof hostApplicationEvents.$inferSelect;
