import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, count, desc, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';

import { DRIZZLE } from '../../../infrastructure/database/database.constants';
import type { Database } from '../../../infrastructure/database/drizzle.provider';
import { hostProfiles } from '../../hosts/host-profile.schema';
import {
  hostApplicationEvents,
  hostApplications,
  type HostApplicationRow,
} from '../../hosting/host-application.schema';
import {
  HostApplicationService,
  REVIEWABLE_STATUSES,
} from '../../hosting/host-application.service';
import { users } from '../../users/users.schema';
import { admins } from '../admin.schema';
import {
  MAX_EXPORT_ROWS,
  csvFilename,
  offsetOf,
  searchAcross,
  toCsv,
  toMeta,
  type CsvColumn,
  type ListQuery,
  type PagedResult,
} from './list-query';

/* ------------------------------ read models ------------------------------- */

export interface ApplicantSummary {
  userId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  country: string | null;
}

export interface ReviewerSummary {
  adminId: string;
  name: string;
  email: string;
  role: string;
}

export interface HostApplicationListItem {
  id: string;
  reference: string;
  applicant: ApplicantSummary;
  status: HostApplicationRow['status'];
  assignedReviewer: ReviewerSummary | null;
  submittedAt: string | null;
  updatedAt: string;
  resubmissionCount: number;
}

export interface ApplicationDocument {
  type: string;
  status: string;
  frontUrl: string | null;
  backUrl: string | null;
}

export interface StatusHistoryEntry {
  at: string;
  from: string | null;
  to: string | null;
  type: string;
  actorType: string;
  actorId: string | null;
  message: string | null;
}

/** What an operator may do to this application right now. */
export type ApplicationAction =
  'ASSIGN' | 'START_REVIEW' | 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES';

export interface HostApplicationDetail extends HostApplicationListItem {
  application: {
    formSchemaVersion: number;
    currentStep: string | null;
    completedSteps: string[];
    reviewStartedAt: string | null;
    reviewedAt: string | null;
    createdAt: string;
  };
  documents: ApplicationDocument[];
  /** The answers, verbatim — the developer section of the detail page. */
  submittedData: Record<string, unknown>;
  /** What the host profile will look like if this is approved. */
  profilePreview: {
    displayName: string | null;
    headline: string | null;
    bio: string | null;
    primaryCity: string | null;
    languages: string[];
    specialties: string[];
    /** Populated once approved; the profile the applicant now owns. */
    hostProfileId: string | null;
    hostProfileStatus: string | null;
  };
  currentReviewer: ReviewerSummary | null;
  decision: {
    reason: string | null;
    reviewComment: string | null;
    decidedAt: string | null;
  };
  statusHistory: StatusHistoryEntry[];
  reviewNotes: string | null;
  availableActions: ApplicationAction[];
}

export interface HostApplicationFilters {
  status?: string[];
  /** Admin id, or the literal `unassigned`. */
  assignedTo?: string;
  submittedFrom?: string;
  submittedTo?: string;
  updatedFrom?: string;
  updatedTo?: string;
}

export interface BulkOutcome {
  succeeded: string[];
  failed: { id: string; reason: string }[];
}

/** Columns an operator may sort by, mapped to real columns. */
const SORTABLE = {
  submittedAt: hostApplications.submittedAt,
  updatedAt: hostApplications.updatedAt,
  createdAt: hostApplications.createdAt,
  applicant: users.fullName,
  status: hostApplications.status,
};

/**
 * The operator's view of host applications.
 *
 * Strictly a read-and-compose layer plus a delegating action layer. Every state
 * change goes through `HostApplicationService`'s `*ByAdmin` methods, which own
 * the guards, the transaction and the audit event — this service never writes to
 * an application table itself. That is what keeps one definition of "a legal
 * review step" in the codebase.
 *
 * Reads join the applicant and the assigned admin so a list row is useful on its
 * own; nothing returns a raw database row.
 */
@Injectable()
export class AdminHostApplicationsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly applications: HostApplicationService,
  ) {}

  /* ---------------------------------- list --------------------------------- */

  async list(
    query: ListQuery,
    filters: HostApplicationFilters,
  ): Promise<PagedResult<HostApplicationListItem>> {
    const where = this.whereFor(query, filters);
    const order = this.orderFor(query);

    const [rows, [counted]] = await Promise.all([
      this.baseQuery().where(where).orderBy(order).limit(query.pageSize).offset(offsetOf(query)),
      this.db
        .select({ value: count() })
        .from(hostApplications)
        .innerJoin(users, eq(users.id, hostApplications.userId))
        .leftJoin(admins, eq(admins.id, hostApplications.assignedToAdminId))
        .where(where),
    ]);

    return { items: rows.map(toListItem), meta: toMeta(query, counted?.value ?? 0) };
  }

  /**
   * The same rows the list would return, as CSV.
   *
   * Reuses the shared `toCsv` helper and the identical predicate, so an export
   * is exactly what the operator is looking at — an export that quietly differs
   * from the screen is worse than no export.
   */
  async exportCsv(
    query: ListQuery,
    filters: HostApplicationFilters,
  ): Promise<{ filename: string; content: string }> {
    const rows = await this.baseQuery()
      .where(this.whereFor(query, filters))
      .orderBy(this.orderFor(query))
      .limit(MAX_EXPORT_ROWS);

    const columns: CsvColumn<HostApplicationListItem>[] = [
      { header: 'Reference', value: (row) => row.reference },
      { header: 'Applicant', value: (row) => row.applicant.name },
      { header: 'Email', value: (row) => row.applicant.email },
      { header: 'Phone', value: (row) => row.applicant.phone },
      { header: 'City', value: (row) => row.applicant.city },
      { header: 'Country', value: (row) => row.applicant.country },
      { header: 'Status', value: (row) => row.status },
      { header: 'Assigned reviewer', value: (row) => row.assignedReviewer?.name ?? '' },
      { header: 'Submitted', value: (row) => row.submittedAt ?? '' },
      { header: 'Updated', value: (row) => row.updatedAt },
      { header: 'Resubmissions', value: (row) => row.resubmissionCount },
    ];

    return {
      filename: csvFilename('host-applications'),
      content: toCsv(rows.map(toListItem), columns),
    };
  }

  /* --------------------------------- detail -------------------------------- */

  async detail(id: string): Promise<HostApplicationDetail> {
    const [row] = await this.baseQuery().where(
      and(eq(hostApplications.id, id), isNull(hostApplications.deletedAt)),
    );

    if (!row) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Application not found.',
      });
    }

    const [events, reviewer, profile] = await Promise.all([
      this.db
        .select()
        .from(hostApplicationEvents)
        .where(eq(hostApplicationEvents.applicationId, id))
        .orderBy(asc(hostApplicationEvents.createdAt)),
      this.reviewerFor(row.application.reviewedByAdminId),
      this.db
        .select({ id: hostProfiles.id, status: hostProfiles.status })
        .from(hostProfiles)
        .where(eq(hostProfiles.userId, row.application.userId))
        .limit(1),
    ]);

    const application = row.application;
    const formData = (application.formData ?? {}) as Record<string, Record<string, unknown>>;

    return {
      ...toListItem(row),
      application: {
        formSchemaVersion: application.formSchemaVersion,
        currentStep: application.currentStep,
        completedSteps: application.completedSteps,
        reviewStartedAt: toIso(application.reviewStartedAt),
        reviewedAt: toIso(application.reviewedAt),
        createdAt: toIso(application.createdAt)!,
      },
      documents: readDocuments(formData),
      submittedData: formData,
      profilePreview: {
        ...readProfilePreview(formData),
        hostProfileId: profile[0]?.id ?? null,
        hostProfileStatus: profile[0]?.status ?? null,
      },
      currentReviewer: reviewer,
      decision: {
        reason: application.decisionReason,
        reviewComment: application.reviewComment,
        decidedAt: toIso(application.reviewedAt),
      },
      statusHistory: events.map((event) => ({
        at: toIso(event.createdAt)!,
        from: event.fromStatus,
        to: event.toStatus,
        type: event.type,
        actorType: event.actorType,
        actorId: event.actorId,
        message: event.message,
      })),
      reviewNotes: application.reviewComment,
      availableActions: availableActions(application),
    };
  }

  /* -------------------------------- actions -------------------------------- */

  assign(adminId: string, id: string) {
    return this.applications.assignByAdmin(adminId, id);
  }

  startReview(adminId: string, id: string) {
    return this.applications.startReviewByAdmin(adminId, id);
  }

  approve(adminId: string, id: string, note?: string) {
    return this.applications.approveByAdmin(adminId, id, note);
  }

  reject(adminId: string, id: string, reason: string) {
    return this.applications.rejectByAdmin(adminId, id, reason);
  }

  requestChanges(adminId: string, id: string, comment: string) {
    return this.applications.requestChangesByAdmin(adminId, id, comment);
  }

  /* --------------------------------- bulk ---------------------------------- */

  /**
   * Runs one action per id, sequentially and independently.
   *
   * Each call is its own transaction inside the domain service, so one
   * application failing its state guard leaves every other one committed. The
   * batch is deliberately *not* wrapped: an operator approving 40 applications
   * expects the 39 valid ones to go through, not to lose all of them because the
   * fortieth was already rejected by a colleague a minute earlier.
   *
   * Sequential rather than parallel because these writes touch shared rows
   * (`users`, `host_profiles`) and a burst of concurrent transactions would
   * trade a clear per-record failure for an opaque deadlock.
   */
  async runBulk(ids: string[], action: (id: string) => Promise<unknown>): Promise<BulkOutcome> {
    const outcome: BulkOutcome = { succeeded: [], failed: [] };

    for (const id of ids) {
      try {
        await action(id);
        outcome.succeeded.push(id);
      } catch (error) {
        outcome.failed.push({ id, reason: describeFailure(error) });
      }
    }

    return outcome;
  }

  /* -------------------------------- internals ------------------------------- */

  /** One shape for list, export and detail, so their columns cannot drift. */
  private baseQuery() {
    return this.db
      .select({
        application: hostApplications,
        applicant: {
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          city: users.city,
          country: users.country,
        },
        reviewer: {
          id: admins.id,
          firstName: admins.firstName,
          lastName: admins.lastName,
          email: admins.email,
          role: admins.role,
        },
      })
      .from(hostApplications)
      .innerJoin(users, eq(users.id, hostApplications.userId))
      .leftJoin(admins, eq(admins.id, hostApplications.assignedToAdminId));
  }

  private whereFor(query: ListQuery, filters: HostApplicationFilters) {
    const clauses = [isNull(hostApplications.deletedAt)];

    // Applications an operator has never seen (still DRAFT) are the applicant's
    // private workspace, not a queue item — the list starts at SUBMITTED.
    clauses.push(sql`${hostApplications.status} <> 'DRAFT'`);

    const search = searchAcross([users.fullName, users.email, users.phone], query.search);
    if (search) {
      // An operator pasting an application id should find it, so the id is
      // matched as text alongside the applicant's details.
      const byId = query.search?.trim()
        ? sql`${hostApplications.id}::text ilike ${`%${query.search.trim()}%`}`
        : undefined;
      clauses.push(byId ? or(search, byId)! : search);
    }

    if (filters.status?.length) {
      // `inArray` rather than a raw `= any(...)`: the driver binds a JS array as
      // a scalar and Postgres rejects it, which surfaced as a 500 on every
      // status filter.
      clauses.push(
        inArray(hostApplications.status, filters.status as HostApplicationRow['status'][]),
      );
    }

    if (filters.assignedTo === 'unassigned') {
      clauses.push(isNull(hostApplications.assignedToAdminId));
    } else if (filters.assignedTo) {
      clauses.push(eq(hostApplications.assignedToAdminId, filters.assignedTo));
    }

    const submittedFrom = toEpoch(filters.submittedFrom);
    if (submittedFrom !== null) clauses.push(gte(hostApplications.submittedAt, submittedFrom));
    const submittedTo = toEpoch(filters.submittedTo, true);
    if (submittedTo !== null) clauses.push(lte(hostApplications.submittedAt, submittedTo));

    const updatedFrom = toEpoch(filters.updatedFrom);
    if (updatedFrom !== null) clauses.push(gte(hostApplications.updatedAt, updatedFrom));
    const updatedTo = toEpoch(filters.updatedTo, true);
    if (updatedTo !== null) clauses.push(lte(hostApplications.updatedAt, updatedTo));

    return and(...clauses);
  }

  private orderFor(query: ListQuery) {
    const column = (query.sortBy && SORTABLE[query.sortBy as keyof typeof SORTABLE]) ?? undefined;
    if (!column) {
      // Newest submission first: the queue an operator works top-down.
      return desc(hostApplications.submittedAt);
    }
    return query.sortDir === 'asc' ? asc(column) : desc(column);
  }

  private async reviewerFor(adminId: string | null): Promise<ReviewerSummary | null> {
    if (!adminId) return null;
    const [row] = await this.db
      .select({
        id: admins.id,
        firstName: admins.firstName,
        lastName: admins.lastName,
        email: admins.email,
        role: admins.role,
      })
      .from(admins)
      .where(eq(admins.id, adminId))
      .limit(1);

    return row
      ? {
          adminId: row.id,
          name: `${row.firstName} ${row.lastName}`.trim(),
          email: row.email,
          role: row.role,
        }
      : null;
  }
}

/* --------------------------------- mapping -------------------------------- */

interface JoinedRow {
  application: HostApplicationRow;
  applicant: {
    id: string;
    fullName: string | null;
    email: string | null;
    phone: string | null;
    city: string | null;
    country: string | null;
  };
  reviewer: {
    id: string | null;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    role: string | null;
  } | null;
}

function toListItem(row: JoinedRow): HostApplicationListItem {
  return {
    id: row.application.id,
    reference: referenceFor(row.application.id),
    applicant: {
      userId: row.applicant.id,
      name: row.applicant.fullName,
      email: row.applicant.email,
      phone: row.applicant.phone,
      city: row.applicant.city,
      country: row.applicant.country,
    },
    status: row.application.status,
    assignedReviewer:
      row.reviewer?.id && row.reviewer.firstName
        ? {
            adminId: row.reviewer.id,
            name: `${row.reviewer.firstName} ${row.reviewer.lastName ?? ''}`.trim(),
            email: row.reviewer.email ?? '',
            role: row.reviewer.role ?? '',
          }
        : null,
    submittedAt: toIso(row.application.submittedAt),
    updatedAt: toIso(row.application.updatedAt)!,
    resubmissionCount: row.application.resubmissionCount,
  };
}

/**
 * A short, human-quotable handle for an application.
 *
 * Applications predate the `TRV-` reference sequences and have no stored
 * reference column; deriving one from the uuid gives operators something to read
 * over the phone without a migration or a second source of truth.
 */
function referenceFor(id: string): string {
  return `APP-${id.slice(0, 8).toUpperCase()}`;
}

function toIso(value: number | null): string | null {
  return value === null ? null : new Date(value).toISOString();
}

/** `2026-08-02` → epoch ms. `endOfDay` pushes to the last millisecond. */
function toEpoch(value: string | undefined, endOfDay = false): number | null {
  if (!value) return null;
  const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

function readDocuments(formData: Record<string, Record<string, unknown>>): ApplicationDocument[] {
  const raw = formData.verification?.documents;
  if (!Array.isArray(raw)) return [];

  return raw
    .filter(
      (entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null,
    )
    .map((entry) => ({
      type: String(entry.type ?? 'UNKNOWN'),
      status: String(entry.status ?? 'PENDING'),
      frontUrl: typeof entry.front === 'string' ? entry.front : null,
      backUrl: typeof entry.back === 'string' ? entry.back : null,
    }));
}

function readProfilePreview(formData: Record<string, Record<string, unknown>>) {
  const about = formData.aboutYou ?? {};
  const hosting = formData.hosting ?? {};
  const asStrings = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];

  return {
    displayName: typeof about.displayName === 'string' ? about.displayName : null,
    headline: typeof about.headline === 'string' ? about.headline : null,
    bio: typeof about.about === 'string' ? about.about : null,
    primaryCity: typeof hosting.primaryCity === 'string' ? hosting.primaryCity : null,
    languages: asStrings(hosting.languages),
    specialties: asStrings(hosting.categories),
  };
}

/**
 * What the operator may do next.
 *
 * Derived from the same status sets the domain guards enforce, so the UI never
 * offers a button the API is going to refuse. The API remains the authority —
 * this only spares the operator a pointless round trip.
 */
function availableActions(application: HostApplicationRow): ApplicationAction[] {
  if (!REVIEWABLE_STATUSES.includes(application.status)) return [];

  const actions: ApplicationAction[] = ['ASSIGN'];
  if (application.status === 'SUBMITTED') actions.push('START_REVIEW');
  actions.push('APPROVE', 'REJECT', 'REQUEST_CHANGES');
  return actions;
}

/** A per-record failure reason an operator can act on, never a stack trace. */
function describeFailure(error: unknown): string {
  const response = (error as { response?: { message?: string; code?: string } })?.response;
  if (response?.message) return response.message;
  if (error instanceof Error && error.message) return error.message;
  return 'The action could not be completed.';
}
