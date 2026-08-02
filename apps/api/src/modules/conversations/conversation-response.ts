import type { ConversationEventRow, ConversationRow, MessageRow } from './conversation.schema';
import { visibleContent } from './message-content';

/** A participant, as the other side needs to render them. */
export interface ConversationParticipant {
  id: string;
  name: string | null;
  avatarUrl: string | null;
}

/** The booking context shown in the conversation header. */
export interface ConversationBookingContext {
  id: string;
  reference: string;
  status: string;
  startsAt: string;
  endsAt: string;
  /** What the traveller agreed to pay, so both sides see the same number. */
  quotedPrice: { amount: number; currency: string } | null;
  /** Scheduled length in minutes, derived from the booking envelope. */
  durationMinutes: number;
}

/** One entry in the conversation's own lifecycle history. */
export interface ConversationTimelineEntry {
  type: string;
  timestamp: number;
  actor: { type: string; id: string | null };
  message: string | null;
  metadata: Record<string, unknown> | null;
}

export interface MessageResponse {
  id: string;
  conversationId: string;
  senderId: string | null;
  type: MessageRow['type'];
  /** Deleted messages return the placeholder, never the original text. */
  content: string;
  metadata: Record<string, unknown> | null;
  createdAt: number;
  editedAt: number | null;
  /** Flags so the client can mark a bubble without inspecting timestamps. */
  isEdited: boolean;
  isDeleted: boolean;
}

/** Inbox row. */
export interface ConversationSummaryResponse {
  id: string;
  /** Human-quotable code shown to users and support. */
  reference: string;
  bookingId: string;
  status: ConversationRow['status'];
  host: ConversationParticipant;
  traveller: ConversationParticipant;
  booking: ConversationBookingContext | null;
  lastMessage: MessageResponse | null;
  lastMessageAt: number | null;
  createdAt: number;
}

/** One conversation with its header context. Messages are paginated separately. */
export interface ConversationDetailResponse extends ConversationSummaryResponse {
  /** Whether the viewer may post right now — server-owned, not re-derived. */
  canSendMessages: boolean;
  /** Lifecycle history: opened, archived, session milestones. */
  timeline: ConversationTimelineEntry[];
}

export function toMessageResponse(row: MessageRow): MessageResponse {
  return {
    id: row.id,
    conversationId: row.conversationId,
    senderId: row.senderId,
    type: row.type,
    content: visibleContent(row.content, row.deletedAt),
    metadata: (row.metadata ?? null) as Record<string, unknown> | null,
    createdAt: row.createdAt,
    editedAt: row.editedAt,
    isEdited: row.editedAt !== null && row.deletedAt === null,
    isDeleted: row.deletedAt !== null,
  };
}

export function toConversationSummaryResponse(
  row: ConversationRow,
  host: ConversationParticipant,
  traveller: ConversationParticipant,
  booking: ConversationBookingContext | null,
  lastMessage: MessageRow | null,
): ConversationSummaryResponse {
  return {
    id: row.id,
    reference: row.reference,
    bookingId: row.bookingId,
    status: row.status,
    host,
    traveller,
    booking,
    lastMessage: lastMessage ? toMessageResponse(lastMessage) : null,
    lastMessageAt: row.lastMessageAt,
    createdAt: row.createdAt,
  };
}

export function toConversationDetailResponse(
  row: ConversationRow,
  host: ConversationParticipant,
  traveller: ConversationParticipant,
  booking: ConversationBookingContext | null,
  lastMessage: MessageRow | null,
  events: ConversationEventRow[],
): ConversationDetailResponse {
  return {
    ...toConversationSummaryResponse(row, host, traveller, booking, lastMessage),
    canSendMessages: row.status === 'ACTIVE',
    timeline: events.map((event) => ({
      type: event.type,
      timestamp: event.createdAt,
      actor: { type: event.actorType, id: event.actorId },
      message: event.message,
      metadata: (event.metadata ?? null) as Record<string, unknown> | null,
    })),
  };
}
