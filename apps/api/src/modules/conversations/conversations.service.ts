import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { and, asc, desc, eq, inArray, lt, or, sql } from 'drizzle-orm';

import {
  CONVERSATION_ARCHIVED,
  CONVERSATION_MESSAGE_CREATED,
  CONVERSATION_MESSAGE_DELETED,
  CONVERSATION_MESSAGE_EDITED,
  type ConversationArchivedEvent,
  type ConversationMessageChangedEvent,
  type ConversationMessageCreatedEvent,
} from '../../common/events/domain-events';
import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import { BookingsService } from '../bookings/bookings.service';
import { HostsService } from '../hosts/hosts.service';
import { UsersService } from '../users/users.service';
import {
  type ConversationBookingContext,
  type ConversationDetailResponse,
  type ConversationParticipant,
  type ConversationSummaryResponse,
  type MessageResponse,
  toConversationDetailResponse,
  toConversationSummaryResponse,
  toMessageResponse,
} from './conversation-response';
import {
  CONVERSATION_REFERENCE_SEQUENCE,
  formatConversationReference,
} from './conversation-reference';
import {
  type ConversationEventRow,
  type ConversationRow,
  type MessageRow,
  conversationEvents,
  conversations,
  messages,
} from './conversation.schema';
import { normaliseMessageContent } from './message-content';

const MESSAGE_PAGE_SIZE = 50;

/** The milestones that open a conversation, written as ordinary messages. */
const OPENING_SYSTEM_MESSAGES = [
  'Booking confirmed — payment received.',
  'Host joined the conversation.',
  'Traveller joined the conversation.',
];

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * The Conversation domain.
 *
 * A conversation exists only because a booking was paid for: it is created by
 * reacting to `booking.confirmed`, never by an API call, which is what makes
 * "no chat before payment" a structural guarantee rather than a check someone
 * can forget. Conversation reads booking context but never writes to it.
 *
 * Delivery is REST today. Every persisted message also publishes
 * `conversation.message.created`, so a WebSocket gateway, SSE stream or push
 * worker can be added later by subscribing — no change to this service.
 */
@Injectable()
export class ConversationsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly bookingsService: BookingsService,
    private readonly usersService: UsersService,
    private readonly hostsService: HostsService,
    private readonly events: EventEmitter2,
  ) {}

  /**
   * Open the conversation for a confirmed booking. Idempotent — the event may be
   * delivered more than once, and a duplicate must not create a second thread or
   * repeat the opening messages.
   */
  async openForConfirmedBooking(input: {
    bookingId: string;
    hostProfileId: string;
    hostUserId: string;
    travellerId: string;
  }): Promise<void> {
    const [existing] = await this.db
      .select({ id: conversations.id })
      .from(conversations)
      .where(eq(conversations.bookingId, input.bookingId))
      .limit(1);
    if (existing) {
      return;
    }

    const reference = await this.nextReference();
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(conversations)
        .values({
          reference,
          bookingId: input.bookingId,
          hostProfileId: input.hostProfileId,
          hostUserId: input.hostUserId,
          travellerId: input.travellerId,
          status: 'ACTIVE',
        })
        .returning();

      await this.writeSystemMessages(tx, row!.id);
      await tx.insert(conversationEvents).values({
        conversationId: row!.id,
        type: 'OPENED',
        actorType: 'SYSTEM',
        actorId: null,
        message: 'Conversation opened after payment.',
        metadata: { bookingId: input.bookingId },
      });
    });

    // Surface the thread on the booking's own timeline, carrying its reference.
    await this.bookingsService.appendTimelineEvent(input.bookingId, {
      type: 'CONVERSATION_CREATED',
      actorType: 'SYSTEM',
      message: 'Conversation opened.',
      metadata: { conversationReference: reference },
    });
  }

  /** Conversations the signed-in user takes part in, most recent activity first. */
  async listForUser(userId: string): Promise<ConversationSummaryResponse[]> {
    const rows = await this.db
      .select()
      .from(conversations)
      .where(or(eq(conversations.hostUserId, userId), eq(conversations.travellerId, userId)))
      .orderBy(desc(sql`coalesce(${conversations.lastMessageAt}, ${conversations.createdAt})`));

    if (rows.length === 0) {
      return [];
    }

    const [participants, bookingsById, lastMessages] = await Promise.all([
      this.participants(rows),
      this.bookingContexts(rows, userId),
      this.lastMessages(rows.map((row) => row.id)),
    ]);

    return rows.map((row) =>
      toConversationSummaryResponse(
        row,
        participants.get(row.hostUserId) ?? this.unknownParticipant(row.hostUserId),
        participants.get(row.travellerId) ?? this.unknownParticipant(row.travellerId),
        bookingsById.get(row.bookingId) ?? null,
        lastMessages.get(row.id) ?? null,
      ),
    );
  }

  async getById(userId: string, conversationId: string): Promise<ConversationDetailResponse> {
    const found = await this.requireParticipant(userId, conversationId);
    const row = await this.archiveIfReviewWindowClosed(found, userId);
    const [participants, bookingsById, lastMessages, events] = await Promise.all([
      this.participants([row]),
      this.bookingContexts([row], userId),
      this.lastMessages([row.id]),
      this.loadEvents(row.id),
    ]);

    return toConversationDetailResponse(
      row,
      participants.get(row.hostUserId) ?? this.unknownParticipant(row.hostUserId),
      participants.get(row.travellerId) ?? this.unknownParticipant(row.travellerId),
      bookingsById.get(row.bookingId) ?? null,
      lastMessages.get(row.id) ?? null,
      events,
    );
  }

  /**
   * A page of messages, newest-first for the cursor and returned oldest-first so
   * the client can append without re-sorting. Cursor pagination (not OFFSET)
   * because messages arrive while a user is paging.
   */
  async listMessages(
    userId: string,
    conversationId: string,
    before?: number,
  ): Promise<MessageResponse[]> {
    await this.requireParticipant(userId, conversationId);

    const rows = await this.db
      .select()
      .from(messages)
      .where(
        and(
          eq(messages.conversationId, conversationId),
          before !== undefined ? lt(messages.createdAt, before) : undefined,
        ),
      )
      .orderBy(desc(messages.createdAt))
      .limit(MESSAGE_PAGE_SIZE);

    return rows.reverse().map(toMessageResponse);
  }

  /** Post a text message. Only an active conversation accepts new messages. */
  async sendMessage(
    userId: string,
    conversationId: string,
    rawContent: string,
  ): Promise<MessageResponse> {
    const found = await this.requireParticipant(userId, conversationId);
    const conversation = await this.archiveIfReviewWindowClosed(found, userId);
    if (conversation.status !== 'ACTIVE') {
      throw new BadRequestException({
        code: 'CONVERSATION_NOT_ACTIVE',
        message: 'This conversation is no longer active.',
      });
    }

    const content = normaliseMessageContent(rawContent);
    if (!content.ok) {
      throw new BadRequestException({ code: 'INVALID_MESSAGE', message: content.error! });
    }

    const message = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(messages)
        .values({
          conversationId,
          senderId: userId,
          type: 'TEXT',
          content: content.value,
        })
        .returning();
      await tx
        .update(conversations)
        .set({ lastMessageAt: row!.createdAt })
        .where(eq(conversations.id, conversationId));
      return row!;
    });

    // The realtime seam — a future gateway subscribes here.
    const event: ConversationMessageCreatedEvent = {
      conversationId,
      messageId: message.id,
      bookingId: conversation.bookingId,
      senderId: userId,
      recipientIds: [conversation.hostUserId, conversation.travellerId].filter(
        (id) => id !== userId,
      ),
      type: message.type,
      createdAt: message.createdAt,
    };
    this.events.emit(CONVERSATION_MESSAGE_CREATED, event);

    return toMessageResponse(message);
  }

  /** Edit your own message. The edit is marked, never silent. */
  async editMessage(
    userId: string,
    messageId: string,
    rawContent: string,
  ): Promise<MessageResponse> {
    await this.requireOwnMessage(userId, messageId);

    const content = normaliseMessageContent(rawContent);
    if (!content.ok) {
      throw new BadRequestException({ code: 'INVALID_MESSAGE', message: content.error! });
    }

    const [updated] = await this.db
      .update(messages)
      .set({ content: content.value, editedAt: Date.now() })
      .where(eq(messages.id, messageId))
      .returning();

    await this.publishMessageChange(CONVERSATION_MESSAGE_EDITED, updated!, userId);
    return toMessageResponse(updated!);
  }

  /**
   * Soft-delete your own message. The row stays so the thread's ordering and
   * history survive; readers see the placeholder instead of the original text.
   */
  async deleteMessage(userId: string, messageId: string): Promise<MessageResponse> {
    await this.requireOwnMessage(userId, messageId);

    const [updated] = await this.db
      .update(messages)
      .set({ deletedAt: Date.now() })
      .where(eq(messages.id, messageId))
      .returning();

    await this.publishMessageChange(CONVERSATION_MESSAGE_DELETED, updated!, userId);
    return toMessageResponse(updated!);
  }

  // ---------------- Reactions to other domains ----------------

  /**
   * Append a system message to a booking's thread. Called by listeners when
   * another domain reports a milestone; the message is an ordinary row so the
   * lifecycle reads inline with what people actually said.
   */
  async appendSystemMessage(bookingId: string, content: string): Promise<void> {
    const [conversation] = await this.db
      .select()
      .from(conversations)
      .where(eq(conversations.bookingId, bookingId))
      .limit(1);
    if (!conversation) {
      return;
    }

    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(messages)
        .values({ conversationId: conversation.id, senderId: null, type: 'SYSTEM', content })
        .returning();
      await tx
        .update(conversations)
        .set({ lastMessageAt: row!.createdAt })
        .where(eq(conversations.id, conversation.id));
    });
  }

  /**
   * Close the thread once the trip is over. History stays readable — it is the
   * record of what was agreed — but nobody can post to a finished booking.
   */
  async archiveForBooking(bookingId: string, reason: string): Promise<void> {
    const [conversation] = await this.db
      .select()
      .from(conversations)
      .where(eq(conversations.bookingId, bookingId))
      .limit(1);
    if (!conversation || conversation.status !== 'ACTIVE') {
      return;
    }

    await this.db.transaction(async (tx) => {
      await tx
        .update(conversations)
        .set({ status: 'ARCHIVED' })
        .where(eq(conversations.id, conversation.id));
      await tx.insert(conversationEvents).values({
        conversationId: conversation.id,
        type: 'ARCHIVED',
        actorType: 'SYSTEM',
        actorId: null,
        message: reason,
        metadata: { bookingId },
      });
    });

    await this.bookingsService.appendTimelineEvent(bookingId, {
      type: 'CONVERSATION_ARCHIVED',
      actorType: 'SYSTEM',
      message: reason,
    });

    const event: ConversationArchivedEvent = {
      conversationId: conversation.id,
      bookingId,
      reason,
      archivedAt: Date.now(),
    };
    this.events.emit(CONVERSATION_ARCHIVED, event);
  }

  /**
   * Close a thread whose review window has lapsed.
   *
   * Evaluated on access rather than by a scheduler: a completed booking whose
   * review deadline has passed has nothing left to discuss, and checking here
   * keeps the conversation and the booking consistent without a background job.
   */
  private async archiveIfReviewWindowClosed(
    conversation: ConversationRow,
    userId: string,
  ): Promise<ConversationRow> {
    if (conversation.status !== 'ACTIVE') {
      return conversation;
    }
    const booking = await this.bookingsService.findContextForParticipant(
      conversation.bookingId,
      userId,
    );
    if (!booking?.completedAt || booking.reviewSubmitted) {
      return conversation;
    }
    if (booking.reviewDeadline === null || Date.now() <= booking.reviewDeadline) {
      return conversation;
    }

    await this.archiveForBooking(conversation.bookingId, 'Review window closed.');
    const [refreshed] = await this.db
      .select()
      .from(conversations)
      .where(eq(conversations.id, conversation.id))
      .limit(1);
    return refreshed ?? conversation;
  }

  // ---------------- internals ----------------

  /** Only the two people on the booking may see or touch the conversation. */
  private async requireParticipant(
    userId: string,
    conversationId: string,
  ): Promise<ConversationRow> {
    const [row] = await this.db
      .select()
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .limit(1);
    if (!row) {
      throw new NotFoundException({
        code: 'CONVERSATION_NOT_FOUND',
        message: 'Conversation not found.',
      });
    }
    if (row.hostUserId !== userId && row.travellerId !== userId) {
      throw new ForbiddenException({
        code: 'CONVERSATION_FORBIDDEN',
        message: 'You do not have access to this conversation.',
      });
    }
    return row;
  }

  /** A message the caller sent, still editable. */
  private async requireOwnMessage(userId: string, messageId: string): Promise<MessageRow> {
    const [row] = await this.db.select().from(messages).where(eq(messages.id, messageId)).limit(1);
    if (!row) {
      throw new NotFoundException({ code: 'MESSAGE_NOT_FOUND', message: 'Message not found.' });
    }

    await this.requireParticipant(userId, row.conversationId);

    if (row.senderId !== userId) {
      throw new ForbiddenException({
        code: 'MESSAGE_FORBIDDEN',
        message: 'You can only change your own messages.',
      });
    }
    if (row.type === 'SYSTEM') {
      throw new BadRequestException({
        code: 'MESSAGE_NOT_EDITABLE',
        message: 'System messages cannot be changed.',
      });
    }
    if (row.deletedAt !== null) {
      throw new BadRequestException({
        code: 'MESSAGE_DELETED',
        message: 'This message was already deleted.',
      });
    }
    return row;
  }

  /** The opening milestones, written as ordinary messages in the thread. */
  private async writeSystemMessages(tx: Transaction, conversationId: string): Promise<void> {
    const now = Date.now();
    await tx.insert(messages).values(
      OPENING_SYSTEM_MESSAGES.map((content, index) => ({
        conversationId,
        senderId: null,
        type: 'SYSTEM' as const,
        content,
        // Stagger so ordering is deterministic within the same millisecond.
        createdAt: now + index,
      })),
    );
    await tx
      .update(conversations)
      .set({ lastMessageAt: now + OPENING_SYSTEM_MESSAGES.length - 1 })
      .where(eq(conversations.id, conversationId));
  }

  private async participants(
    rows: ConversationRow[],
  ): Promise<Map<string, ConversationParticipant>> {
    const userIds = [...new Set(rows.flatMap((row) => [row.hostUserId, row.travellerId]))];
    const [users, hostProfiles] = await Promise.all([
      this.usersService.findManyByIds(userIds),
      this.hostsService.findSummariesByIds([...new Set(rows.map((row) => row.hostProfileId))]),
    ]);

    // A host is shown by their public host identity; a traveller by their account.
    const hostByUserId = new Map(
      [...hostProfiles.values()].map((profile) => [profile.userId, profile]),
    );

    const result = new Map<string, ConversationParticipant>();
    for (const [id, user] of users) {
      const hostProfile = hostByUserId.get(id);
      result.set(id, {
        id,
        name: hostProfile?.displayName ?? user.fullName,
        avatarUrl: hostProfile?.avatarUrl ?? user.profilePictureUrl,
      });
    }
    return result;
  }

  /** Booking context for the header. Read-only — Conversation never writes bookings. */
  private async bookingContexts(
    rows: ConversationRow[],
    userId: string,
  ): Promise<Map<string, ConversationBookingContext>> {
    const result = new Map<string, ConversationBookingContext>();
    await Promise.all(
      rows.map(async (row) => {
        const booking = await this.bookingsService.findContextForParticipant(row.bookingId, userId);
        if (booking) {
          result.set(row.bookingId, booking);
        }
      }),
    );
    return result;
  }

  private async lastMessages(conversationIds: string[]): Promise<Map<string, MessageRow>> {
    if (conversationIds.length === 0) {
      return new Map();
    }
    // One query, newest-first; the first row seen per conversation is its latest.
    const rows = await this.db
      .select()
      .from(messages)
      .where(inArray(messages.conversationId, conversationIds))
      .orderBy(desc(messages.createdAt));

    const result = new Map<string, MessageRow>();
    for (const row of rows) {
      if (!result.has(row.conversationId)) {
        result.set(row.conversationId, row);
      }
    }
    return result;
  }

  private unknownParticipant(id: string): ConversationParticipant {
    return { id, name: null, avatarUrl: null };
  }

  private async loadEvents(conversationId: string): Promise<ConversationEventRow[]> {
    return this.db
      .select()
      .from(conversationEvents)
      .where(eq(conversationEvents.conversationId, conversationId))
      .orderBy(asc(conversationEvents.createdAt));
  }

  /** Announce a message change so future consumers can reconcile their copy. */
  private async publishMessageChange(
    eventName: string,
    message: MessageRow,
    actorId: string,
  ): Promise<void> {
    const [conversation] = await this.db
      .select()
      .from(conversations)
      .where(eq(conversations.id, message.conversationId))
      .limit(1);
    if (!conversation) {
      return;
    }
    const event: ConversationMessageChangedEvent = {
      conversationId: conversation.id,
      messageId: message.id,
      bookingId: conversation.bookingId,
      actorId,
      recipientIds: [conversation.hostUserId, conversation.travellerId].filter(
        (id) => id !== actorId,
      ),
      changedAt: Date.now(),
    };
    this.events.emit(eventName, event);
  }

  /** Next value from the sequence backing conversation references. */
  private async nextReference(): Promise<string> {
    const result = await this.db.execute<{ nextval: string }>(
      sql.raw(`SELECT nextval('${CONVERSATION_REFERENCE_SEQUENCE}')`),
    );
    const rows = result as unknown as { nextval: string }[];
    return formatConversationReference(Number(rows[0]!.nextval));
  }
}
