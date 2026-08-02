import type { BookingRequestDetails } from './booking-request';
import type { BookingEventRow, BookingRow, BookingSlotRow } from './booking.schema';
import { reviewDeadline } from '../trust/review-rules';
import { type BookingNextAction, nextActionFor, nextStates } from './booking-state';

/** A time interval, as ISO-8601 instants. */
export interface BookingSlotResponse {
  startsAt: string;
  endsAt: string;
  sequence: number;
}

/**
 * One entry in the booking timeline — the append-only history the client renders
 * chronologically. Carries who acted and any structured detail, so the UI never
 * has to reconstruct what happened from status changes alone.
 */
export interface BookingTimelineEntry {
  type: string;
  timestamp: number;
  actor: { type: string; id: string | null };
  fromStatus: string | null;
  toStatus: string | null;
  message: string | null;
  metadata: Record<string, unknown> | null;
}

/** The other party on a booking, as each side needs to see them. */
export interface BookingCounterparty {
  id: string;
  name: string | null;
  avatarUrl: string | null;
}

/**
 * Every user-facing reference for this booking, gathered from its own timeline.
 *
 * Other domains record their reference in the event metadata when they act, so
 * the traveller sees one set of quotable codes without Bookings ever reading
 * another domain's tables.
 */
export interface BookingReferences {
  booking: string;
  payment: string | null;
  conversation: string | null;
  session: string | null;
  review: string | null;
}

/** Money as integer minor units + ISO-4217, matching the rest of the API. */
export interface BookingMoney {
  amount: number;
  currency: string;
}

/** List-row shape for "my bookings" / "my requests". */
export interface BookingSummaryResponse {
  id: string;
  reference: string;
  status: BookingRow['status'];
  /** What the booking is waiting on — computed server-side, never re-derived by clients. */
  nextAction: BookingNextAction;
  durationType: BookingRow['durationType'];
  startsAt: string;
  endsAt: string;
  timezone: string;
  groupSize: number;
  quotedPrice: BookingMoney | null;
  host: BookingCounterparty;
  traveller: BookingCounterparty;
  createdAt: number;
}

/** Full booking, including the request payload and the audit timeline. */
export interface BookingDetailResponse extends BookingSummaryResponse {
  experienceId: string | null;
  adults: number;
  children: number;
  infants: number;
  languages: string[];
  accessibilityNeeds: string[];
  meetingPreference: BookingRow['meetingPreference'];
  meetingPointNote: string | null;
  requestDetails: BookingRequestDetails;
  decisionDueAt: string;
  acceptedAt: number | null;
  /** Practical guidance the host added when accepting. */
  hostAcceptanceNote: string | null;
  /** When payment must be completed by. Set on acceptance. */
  paymentDueAt: string | null;
  confirmedAt: number | null;
  rejectedAt: number | null;
  rejectReasonCode: BookingRow['rejectReasonCode'];
  rejectReasonNote: string | null;
  /** Quotable codes for this booking and everything attached to it. */
  references: BookingReferences;
  /** Review state — server-owned, so the client never has to work it out. */
  canReview: boolean;
  reviewSubmitted: boolean;
  reviewDeadline: number | null;
  /** Verified session facts. Null until check-in/check-out actually happen. */
  actualStartedAt: number | null;
  actualCompletedAt: number | null;
  actualDurationMinutes: number | null;
  slots: BookingSlotResponse[];
  timeline: BookingTimelineEntry[];
  /** Transitions currently available — drives client affordances without duplicating the state machine. */
  availableActions: BookingRow['status'][];
}

export function toSlotResponse(row: BookingSlotRow): BookingSlotResponse {
  return {
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    sequence: row.sequence,
  };
}

export function toBookingSummaryResponse(
  row: BookingRow,
  host: BookingCounterparty,
  traveller: BookingCounterparty,
): BookingSummaryResponse {
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    nextAction: nextActionFor(row.status),
    durationType: row.durationType,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    timezone: row.timezone,
    groupSize: row.groupSize,
    quotedPrice:
      row.quotedAmount !== null && row.quotedCurrency !== null
        ? { amount: row.quotedAmount, currency: row.quotedCurrency }
        : null,
    host,
    traveller,
    createdAt: row.createdAt,
  };
}

/** Pull a reference out of whichever timeline entry carried it. */
function referenceFrom(events: BookingEventRow[], key: string): string | null {
  for (const event of events) {
    const value = (event.metadata as Record<string, unknown> | null)?.[key];
    if (typeof value === 'string') {
      return value;
    }
  }
  return null;
}

export function toBookingDetailResponse(
  row: BookingRow,
  host: BookingCounterparty,
  traveller: BookingCounterparty,
  slots: BookingSlotRow[],
  events: BookingEventRow[],
): BookingDetailResponse {
  const reviewSubmitted = events.some((event) => event.type === 'REVIEW_SUBMITTED');
  const deadline = row.actualCompletedAt ? reviewDeadline(row.actualCompletedAt) : null;

  return {
    ...toBookingSummaryResponse(row, host, traveller),
    experienceId: row.experienceId,
    adults: row.adults,
    children: row.children,
    infants: row.infants,
    languages: row.languages ?? [],
    accessibilityNeeds: row.accessibilityNeeds ?? [],
    meetingPreference: row.meetingPreference,
    meetingPointNote: row.meetingPointNote,
    requestDetails: (row.requestDetails ?? {}) as BookingRequestDetails,
    decisionDueAt: row.decisionDueAt.toISOString(),
    acceptedAt: row.acceptedAt,
    hostAcceptanceNote: row.hostAcceptanceNote,
    paymentDueAt: row.paymentDueAt?.toISOString() ?? null,
    confirmedAt: row.confirmedAt,
    rejectedAt: row.rejectedAt,
    rejectReasonCode: row.rejectReasonCode,
    rejectReasonNote: row.rejectReasonNote,
    references: {
      booking: row.reference,
      payment: referenceFrom(events, 'paymentReference'),
      conversation: referenceFrom(events, 'conversationReference'),
      session: referenceFrom(events, 'sessionReference'),
      review: referenceFrom(events, 'reviewReference'),
    },
    canReview:
      row.status === 'COMPLETED' && !reviewSubmitted && deadline !== null && Date.now() <= deadline,
    reviewSubmitted,
    reviewDeadline: deadline,
    actualStartedAt: row.actualStartedAt,
    actualCompletedAt: row.actualCompletedAt,
    actualDurationMinutes: row.actualDurationMinutes,
    slots: slots.map(toSlotResponse),
    timeline: events.map((event) => ({
      type: event.type,
      timestamp: event.createdAt,
      actor: { type: event.actorType, id: event.actorId },
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      message: event.message,
      metadata: (event.metadata ?? null) as Record<string, unknown> | null,
    })),
    availableActions: nextStates(row.status),
  };
}
