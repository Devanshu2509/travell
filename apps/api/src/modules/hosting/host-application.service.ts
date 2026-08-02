import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database, DbExecutor } from '../../infrastructure/database/drizzle.provider';
import type { ApplicationFormData } from '../hosts/host-profile.prefill';
import { HostsService } from '../hosts/hosts.service';
import { UsersService } from '../users/users.service';
import { validateApplication } from './application-form';
import {
  type ApplicantApplicationResponse,
  type ReviewApplicationResponse,
  notStartedResponse,
  toApplicantResponse,
  toReviewResponse,
} from './host-application-response';
import {
  type HostApplicationRow,
  hostApplicationEvents,
  hostApplications,
} from './host-application.schema';
import type { SaveStepDto } from './dto/save-step.dto';

type Status = HostApplicationRow['status'];

/** States in which the applicant may still edit / save the form. */
const EDITABLE: Status[] = ['DRAFT', 'CHANGES_REQUESTED'];
/**
 * Stands in for "the actor is an operator" in the shared reviewable guard. It
 * can never match a real `users.id`, so the self-review check passes for admins
 * without that check being weakened for the user-facing reviewer path.
 */
const ADMIN_ACTOR = '__admin__';

/**
 * The states a reviewer may still act on.
 *
 * Exported because the admin layer needs to tell an operator which buttons are
 * live, and a second copy of this list is a bug waiting to happen — it already
 * was one: a duplicated version that wrongly included CHANGES_REQUESTED made the
 * panel offer actions the API then refused.
 */
export const REVIEWABLE_STATUSES: Status[] = ['SUBMITTED', 'UNDER_REVIEW'];

const REVIEWABLE = REVIEWABLE_STATUSES;

interface EventInput {
  type: string;
  actorType: 'USER' | 'ADMIN' | 'SYSTEM';
  actorId: string | null;
  fromStatus: Status | null;
  toStatus: Status | null;
  message?: string | null;
}

/**
 * Host application workflow. Talks to Drizzle directly (no repository).
 * Applicant methods operate on "my" application (by user id); reviewer methods
 * operate by application id and are the backend for the future Ops tooling.
 */
@Injectable()
export class HostApplicationService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly usersService: UsersService,
    private readonly hostsService: HostsService,
  ) {}

  // ---------------- Applicant ----------------

  async getForUser(userId: string): Promise<ApplicantApplicationResponse> {
    const row = await this.findByUser(userId);
    if (!row) {
      return notStartedResponse();
    }
    return toApplicantResponse(row, await this.loadEvents(row.id));
  }

  /** Idempotent: returns the existing application, or creates a fresh draft. */
  async start(userId: string): Promise<ApplicantApplicationResponse> {
    const existing = await this.findByUser(userId);
    if (existing) {
      return toApplicantResponse(existing, await this.loadEvents(existing.id));
    }

    const [row] = await this.db
      .insert(hostApplications)
      .values({ userId, status: 'DRAFT', currentStep: 'aboutYou' })
      .returning();

    await this.recordEvent(row!.id, {
      type: 'STARTED',
      actorType: 'USER',
      actorId: userId,
      fromStatus: null,
      toStatus: 'DRAFT',
    });
    return toApplicantResponse(row!, await this.loadEvents(row!.id));
  }

  /** Autosave one step. No validation, no event — just persist. */
  async saveStep(userId: string, dto: SaveStepDto): Promise<ApplicantApplicationResponse> {
    const row = await this.requireByUser(userId);
    if (!EDITABLE.includes(row.status)) {
      throw new BadRequestException({
        code: 'APPLICATION_NOT_EDITABLE',
        message: 'This application can no longer be edited.',
      });
    }

    const changes: Partial<HostApplicationRow> = {};
    if (dto.section && dto.data) {
      changes.formData = {
        ...(row.formData as Record<string, unknown>),
        [dto.section]: dto.data,
      };
    }
    if (dto.currentStep !== undefined) {
      changes.currentStep = dto.currentStep;
    }
    if (dto.completedSteps !== undefined) {
      changes.completedSteps = dto.completedSteps;
    }

    const [updated] = await this.db
      .update(hostApplications)
      .set(changes)
      .where(eq(hostApplications.id, row.id))
      .returning();
    return toApplicantResponse(updated!, await this.loadEvents(row.id));
  }

  /** Validate and move DRAFT / CHANGES_REQUESTED → SUBMITTED. */
  async submit(userId: string): Promise<ApplicantApplicationResponse> {
    const row = await this.requireByUser(userId);
    if (!EDITABLE.includes(row.status)) {
      throw new BadRequestException({
        code: 'APPLICATION_NOT_SUBMITTABLE',
        message: 'This application cannot be submitted from its current state.',
      });
    }

    const { success, issues } = validateApplication(row.formData);
    if (!success) {
      throw new BadRequestException({
        code: 'APPLICATION_INCOMPLETE',
        message: 'Some required information is missing or invalid.',
        details: issues,
      });
    }

    const isResubmit = row.status === 'CHANGES_REQUESTED';
    const [updated] = await this.db
      .update(hostApplications)
      .set({
        status: 'SUBMITTED',
        submittedAt: Date.now(),
        resubmissionCount: isResubmit ? row.resubmissionCount + 1 : row.resubmissionCount,
      })
      .where(eq(hostApplications.id, row.id))
      .returning();

    await this.recordEvent(row.id, {
      type: isResubmit ? 'RESUBMITTED' : 'SUBMITTED',
      actorType: 'USER',
      actorId: userId,
      fromStatus: row.status,
      toStatus: 'SUBMITTED',
    });
    return toApplicantResponse(updated!, await this.loadEvents(row.id));
  }

  // ---------------- Reviewer (backend only; RBAC guard deferred) ----------------

  async listForReview(): Promise<ReviewApplicationResponse[]> {
    const rows = await this.db
      .select()
      .from(hostApplications)
      .where(isNull(hostApplications.deletedAt))
      .orderBy(desc(hostApplications.submittedAt));
    // Queue view: no per-row timeline (kept light; detail endpoint has full history).
    return rows.map((row) => toReviewResponse(row, []));
  }

  async getForReview(id: string): Promise<ReviewApplicationResponse> {
    const row = await this.requireById(id);
    return toReviewResponse(row, await this.loadEvents(id));
  }

  /**
   * Claim an application for review (set the assignee) without changing status —
   * supports the future Ops flow of claiming before opening a review.
   */
  async assign(reviewerId: string, id: string): Promise<ReviewApplicationResponse> {
    const row = await this.requireReviewable(reviewerId, id, REVIEWABLE);
    const [updated] = await this.db
      .update(hostApplications)
      .set({ assignedTo: reviewerId })
      .where(eq(hostApplications.id, id))
      .returning();
    await this.recordEvent(id, {
      type: 'ASSIGNED',
      actorType: 'ADMIN',
      actorId: reviewerId,
      fromStatus: row.status,
      toStatus: row.status,
    });
    return toReviewResponse(updated!, await this.loadEvents(id));
  }

  async startReview(reviewerId: string, id: string): Promise<ReviewApplicationResponse> {
    const row = await this.requireReviewable(reviewerId, id, ['SUBMITTED']);
    const [updated] = await this.db
      .update(hostApplications)
      .set({ status: 'UNDER_REVIEW', reviewStartedAt: Date.now(), assignedTo: reviewerId })
      .where(eq(hostApplications.id, id))
      .returning();
    await this.recordEvent(id, {
      type: 'REVIEW_STARTED',
      actorType: 'ADMIN',
      actorId: reviewerId,
      fromStatus: row.status,
      toStatus: 'UNDER_REVIEW',
    });
    return toReviewResponse(updated!, await this.loadEvents(id));
  }

  /**
   * Approve an application — atomically.
   *
   * Approving is four writes that only make sense together: the decision on the
   * application, the event that records it, the user becoming an approved host,
   * and their prefilled DRAFT profile. Before this was one transaction, a
   * failure between them could leave an APPROVED application whose applicant was
   * never marked as a host — a state no screen in the product can explain and
   * no operator can fix from the UI.
   *
   * Behaviour is unchanged; only the atomicity is new.
   */
  async approve(reviewerId: string, id: string, note?: string): Promise<ReviewApplicationResponse> {
    return this.db.transaction(async (tx) => {
      const result = await this.decide(
        reviewerId,
        id,
        'APPROVED',
        'APPROVED',
        { decisionReason: note ?? null },
        undefined,
        tx,
      );
      // The application stays as an immutable historical record; the marketplace
      // reads only the profile. Both remain idempotent.
      await this.usersService.markAsHost(result.userId, tx);
      await this.hostsService.ensureProfileFromApplication(
        result.userId,
        result.formData as ApplicationFormData,
        tx,
      );
      return result;
    });
  }

  async reject(reviewerId: string, id: string, reason: string): Promise<ReviewApplicationResponse> {
    return this.decide(reviewerId, id, 'REJECTED', 'REJECTED', { decisionReason: reason }, reason);
  }

  async requestChanges(
    reviewerId: string,
    id: string,
    comment: string,
  ): Promise<ReviewApplicationResponse> {
    return this.decide(
      reviewerId,
      id,
      'CHANGES_REQUESTED',
      'CHANGES_REQUESTED',
      { reviewComment: comment },
      comment,
    );
  }

  // ---------------- internals ----------------

  private async decide(
    reviewerId: string,
    id: string,
    toStatus: Status,
    eventType: string,
    extra: Partial<HostApplicationRow>,
    message?: string,
    executor: DbExecutor = this.db,
  ): Promise<ReviewApplicationResponse> {
    const row = await this.requireReviewable(reviewerId, id, REVIEWABLE, executor);
    const [updated] = await executor
      .update(hostApplications)
      .set({ status: toStatus, reviewedBy: reviewerId, reviewedAt: Date.now(), ...extra })
      .where(eq(hostApplications.id, id))
      .returning();
    await this.recordEvent(
      id,
      {
        type: eventType,
        actorType: 'ADMIN',
        actorId: reviewerId,
        fromStatus: row.status,
        toStatus,
        message: message ?? null,
      },
      executor,
    );
    return toReviewResponse(updated!, await this.loadEvents(id, executor));
  }

  /* ------------------------- admin-initiated review ------------------------- */

  /**
   * The same review workflow, performed by a platform operator.
   *
   * These do not re-implement any transition. Each one runs the identical
   * `requireReviewable` state guard and the identical `decide` path as the
   * user-facing reviewer methods; the only differences are which column records
   * the reviewer (`*_admin_id`, foreign-keyed to `admins`) and that the
   * self-review check is vacuous — an operator is never the applicant.
   *
   * Approval still routes through `approve`, so becoming a host, the profile
   * prefill and the audit event all happen exactly once and in one place.
   */
  async assignByAdmin(adminId: string, id: string): Promise<ReviewApplicationResponse> {
    const row = await this.requireReviewable(ADMIN_ACTOR, id, REVIEWABLE);
    const [updated] = await this.db
      .update(hostApplications)
      .set({ assignedToAdminId: adminId })
      .where(eq(hostApplications.id, id))
      .returning();
    await this.recordEvent(id, {
      type: 'ASSIGNED',
      actorType: 'ADMIN',
      actorId: adminId,
      fromStatus: row.status,
      toStatus: row.status,
    });
    return toReviewResponse(updated!, await this.loadEvents(id));
  }

  async startReviewByAdmin(adminId: string, id: string): Promise<ReviewApplicationResponse> {
    const row = await this.requireReviewable(ADMIN_ACTOR, id, ['SUBMITTED']);
    const [updated] = await this.db
      .update(hostApplications)
      .set({
        status: 'UNDER_REVIEW',
        reviewStartedAt: Date.now(),
        assignedToAdminId: adminId,
      })
      .where(eq(hostApplications.id, id))
      .returning();
    await this.recordEvent(id, {
      type: 'REVIEW_STARTED',
      actorType: 'ADMIN',
      actorId: adminId,
      fromStatus: row.status,
      toStatus: 'UNDER_REVIEW',
    });
    return toReviewResponse(updated!, await this.loadEvents(id));
  }

  /** Operator approval. Atomic, with identical downstream effects to {@link approve}. */
  async approveByAdmin(
    adminId: string,
    id: string,
    note?: string,
  ): Promise<ReviewApplicationResponse> {
    return this.db.transaction(async (tx) => {
      const result = await this.decideAsAdmin(
        adminId,
        id,
        'APPROVED',
        'APPROVED',
        { decisionReason: note ?? null },
        undefined,
        tx,
      );
      await this.usersService.markAsHost(result.userId, tx);
      await this.hostsService.ensureProfileFromApplication(
        result.userId,
        result.formData as ApplicationFormData,
        tx,
      );
      return result;
    });
  }

  async rejectByAdmin(
    adminId: string,
    id: string,
    reason: string,
  ): Promise<ReviewApplicationResponse> {
    return this.decideAsAdmin(
      adminId,
      id,
      'REJECTED',
      'REJECTED',
      { decisionReason: reason },
      reason,
    );
  }

  async requestChangesByAdmin(
    adminId: string,
    id: string,
    comment: string,
  ): Promise<ReviewApplicationResponse> {
    return this.decideAsAdmin(
      adminId,
      id,
      'CHANGES_REQUESTED',
      'CHANGES_REQUESTED',
      { reviewComment: comment },
      comment,
    );
  }

  /** `decide`, writing the operator into the admin reviewer column. */
  private async decideAsAdmin(
    adminId: string,
    id: string,
    toStatus: Status,
    eventType: string,
    extra: Partial<HostApplicationRow>,
    message?: string,
    executor: DbExecutor = this.db,
  ): Promise<ReviewApplicationResponse> {
    const row = await this.requireReviewable(ADMIN_ACTOR, id, REVIEWABLE, executor);
    const [updated] = await executor
      .update(hostApplications)
      .set({
        status: toStatus,
        reviewedByAdminId: adminId,
        reviewedAt: Date.now(),
        ...extra,
      })
      .where(eq(hostApplications.id, id))
      .returning();
    await this.recordEvent(
      id,
      {
        type: eventType,
        actorType: 'ADMIN',
        actorId: adminId,
        fromStatus: row.status,
        toStatus,
        message: message ?? null,
      },
      executor,
    );
    return toReviewResponse(updated!, await this.loadEvents(id, executor));
  }

  private async requireReviewable(
    reviewerId: string,
    id: string,
    from: Status[],
    executor: DbExecutor = this.db,
  ): Promise<HostApplicationRow> {
    const row = await this.requireById(id, executor);
    if (row.userId === reviewerId) {
      throw new ForbiddenException({
        code: 'SELF_REVIEW_FORBIDDEN',
        message: 'You cannot review your own application.',
      });
    }
    if (!from.includes(row.status)) {
      throw new BadRequestException({
        code: 'APPLICATION_INVALID_STATE',
        message: `Cannot perform this action while the application is ${row.status}.`,
      });
    }
    return row;
  }

  private async findByUser(userId: string): Promise<HostApplicationRow | null> {
    const [row] = await this.db
      .select()
      .from(hostApplications)
      .where(and(eq(hostApplications.userId, userId), isNull(hostApplications.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  private async requireByUser(userId: string): Promise<HostApplicationRow> {
    const row = await this.findByUser(userId);
    if (!row) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'No application found. Start one first.',
      });
    }
    return row;
  }

  private async requireById(
    id: string,
    executor: DbExecutor = this.db,
  ): Promise<HostApplicationRow> {
    const [row] = await executor
      .select()
      .from(hostApplications)
      .where(and(eq(hostApplications.id, id), isNull(hostApplications.deletedAt)))
      .limit(1);
    if (!row) {
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Application not found.',
      });
    }
    return row;
  }

  private async loadEvents(applicationId: string, executor: DbExecutor = this.db) {
    // Reads the events written moments ago inside the same transaction, so the
    // response reflects the decision rather than the state before it.
    return executor
      .select()
      .from(hostApplicationEvents)
      .where(eq(hostApplicationEvents.applicationId, applicationId))
      .orderBy(asc(hostApplicationEvents.createdAt));
  }

  private async recordEvent(
    applicationId: string,
    event: EventInput,
    executor: DbExecutor = this.db,
  ): Promise<void> {
    await executor.insert(hostApplicationEvents).values({ applicationId, ...event });
  }
}
