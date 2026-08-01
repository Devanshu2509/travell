import type { HostApplicationEventRow, HostApplicationRow } from './host-application.schema';

export type ApplicationStatus = HostApplicationRow['status'] | 'NOT_STARTED';

export interface TimelineEntry {
  type: string;
  fromStatus: string | null;
  toStatus: string | null;
  message: string | null;
  createdAt: number;
}

/** What the applicant sees — their answers, status, reviewer comments, timeline. */
export interface ApplicantApplicationResponse {
  status: ApplicationStatus;
  formSchemaVersion: number;
  formData: Record<string, unknown>;
  currentStep: string | null;
  completedSteps: string[];
  submittedAt: number | null;
  reviewedAt: number | null;
  reviewComment: string | null; // shown when changes requested
  decisionReason: string | null; // reason on approve/reject
  resubmissionCount: number;
  canEdit: boolean; // DRAFT or CHANGES_REQUESTED
  timeline: TimelineEntry[];
}

/** Everything a reviewer needs, including internal assignment fields. */
export interface ReviewApplicationResponse extends ApplicantApplicationResponse {
  id: string;
  userId: string;
  assignedTo: string | null;
  reviewedBy: string | null;
  reviewStartedAt: number | null;
}

function toTimeline(events: HostApplicationEventRow[]): TimelineEntry[] {
  return events.map((event) => ({
    type: event.type,
    fromStatus: event.fromStatus,
    toStatus: event.toStatus,
    message: event.message,
    createdAt: event.createdAt,
  }));
}

/** The synthetic response when a user has never started an application. */
export function notStartedResponse(): ApplicantApplicationResponse {
  return {
    status: 'NOT_STARTED',
    formSchemaVersion: 0,
    formData: {},
    currentStep: null,
    completedSteps: [],
    submittedAt: null,
    reviewedAt: null,
    reviewComment: null,
    decisionReason: null,
    resubmissionCount: 0,
    canEdit: false,
    timeline: [],
  };
}

export function toApplicantResponse(
  row: HostApplicationRow,
  events: HostApplicationEventRow[],
): ApplicantApplicationResponse {
  return {
    status: row.status,
    formSchemaVersion: row.formSchemaVersion,
    formData: (row.formData ?? {}) as Record<string, unknown>,
    currentStep: row.currentStep,
    completedSteps: row.completedSteps,
    submittedAt: row.submittedAt,
    reviewedAt: row.reviewedAt,
    reviewComment: row.reviewComment,
    decisionReason: row.decisionReason,
    resubmissionCount: row.resubmissionCount,
    canEdit: row.status === 'DRAFT' || row.status === 'CHANGES_REQUESTED',
    timeline: toTimeline(events),
  };
}

export function toReviewResponse(
  row: HostApplicationRow,
  events: HostApplicationEventRow[],
): ReviewApplicationResponse {
  return {
    ...toApplicantResponse(row, events),
    id: row.id,
    userId: row.userId,
    assignedTo: row.assignedTo,
    reviewedBy: row.reviewedBy,
    reviewStartedAt: row.reviewStartedAt,
  };
}
