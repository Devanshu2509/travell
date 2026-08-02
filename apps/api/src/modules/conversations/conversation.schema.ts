import { bigint, index, jsonb, pgEnum, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { v7 as uuidv7 } from 'uuid';

import { bookings } from '../bookings/booking.schema';
import { hostProfiles } from '../hosts/host-profile.schema';
import { users } from '../users/users.schema';

/**
 * `ACTIVE` — both parties can post.
 * `ARCHIVED` — the trip is over; history stays readable, nobody can post.
 * `CLOSED` — shut by moderation or support.
 *
 * History is never deleted: a conversation is the record of what two people
 * agreed, and it is the first thing anyone asks for in a dispute.
 */
export const conversationStatusEnum = pgEnum('conversation_status', [
  'ACTIVE',
  'ARCHIVED',
  'CLOSED',
]);

/**
 * Message kinds. `TEXT` and `SYSTEM` are implemented; the rest are declared so
 * attachments arrive as a new type plus a storage adapter, never a migration.
 *
 * `SYSTEM` messages are ordinary rows in the same thread — lifecycle milestones
 * read in sequence with what people said, and clients render them without a
 * special case.
 */
export const messageTypeEnum = pgEnum('message_type', [
  'TEXT',
  'SYSTEM',
  'IMAGE',
  'LOCATION',
  'VOICE',
  'FILE',
]);

/**
 * A conversation between the traveller and the host of one booking.
 *
 * Created automatically when a booking reaches CONFIRMED — never manually, and
 * never before payment. Keyed one-to-one to the booking (`booking_id` unique) so
 * two trips with the same host stay separate threads with their own context.
 *
 * Participants are stored as user ids rather than derived from the booking on
 * every read: the conversation must remain answerable even as booking data
 * evolves, and authorization should not depend on another domain being reachable.
 */
export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    /** Human-quotable code (TRV-CHAT-20260801-000001). The UUID is never shown. */
    reference: text('conversation_reference').notNull().unique(),
    bookingId: uuid('booking_id')
      .notNull()
      .unique()
      .references(() => bookings.id),
    hostProfileId: uuid('host_profile_id')
      .notNull()
      .references(() => hostProfiles.id),
    /** The user behind the host profile — conversations are between people. */
    hostUserId: uuid('host_user_id')
      .notNull()
      .references(() => users.id),
    travellerId: uuid('traveller_id')
      .notNull()
      .references(() => users.id),

    status: conversationStatusEnum('status').notNull().default('ACTIVE'),
    /** Denormalised for inbox ordering without touching the messages table. */
    lastMessageAt: bigint('last_message_at', { mode: 'number' }),

    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
    updatedAt: bigint('updated_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now())
      .$onUpdateFn(() => Date.now()),
  },
  (table) => [
    index('conversations_host_idx').on(table.hostUserId, table.lastMessageAt),
    index('conversations_traveller_idx').on(table.travellerId, table.lastMessageAt),
  ],
);

/**
 * One message. Edits and deletes are recorded, never silent: `edited_at` marks a
 * changed message and `deleted_at` tombstones one without removing the row, so
 * the thread's shape and ordering survive.
 *
 * `sender_id` is null only for SYSTEM messages, which nobody authored.
 */
export const messages = pgTable(
  'messages',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id),
    /** Null for SYSTEM messages. */
    senderId: uuid('sender_id').references(() => users.id),

    type: messageTypeEnum('type').notNull().default('TEXT'),
    content: text('content').notNull(),
    /** Reserved for attachments, coordinates, durations — anything type-specific. */
    metadata: jsonb('metadata'),

    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
    editedAt: bigint('edited_at', { mode: 'number' }),
    deletedAt: bigint('deleted_at', { mode: 'number' }),
  },
  (table) => [index('messages_conversation_idx').on(table.conversationId, table.createdAt)],
);

/**
 * Append-only record of conversation lifecycle changes (opened, archived,
 * closed). Mirrors `booking_events` / `payment_events`; never mutated.
 */
export const conversationEvents = pgTable(
  'conversation_events',
  {
    id: uuid('id')
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id),
    type: text('type').notNull(), // OPENED | ARCHIVED | CLOSED
    actorType: text('actor_type').notNull(), // TRAVELLER | HOST | SYSTEM | ADMIN
    actorId: uuid('actor_id'),
    message: text('message'),
    metadata: jsonb('metadata'),
    createdAt: bigint('created_at', { mode: 'number' })
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (table) => [
    index('conversation_events_conversation_idx').on(table.conversationId, table.createdAt),
  ],
);

export type ConversationRow = typeof conversations.$inferSelect;
export type NewConversationRow = typeof conversations.$inferInsert;
export type MessageRow = typeof messages.$inferSelect;
export type NewMessageRow = typeof messages.$inferInsert;
export type ConversationEventRow = typeof conversationEvents.$inferSelect;
export type ConversationStatus = ConversationRow['status'];
export type MessageType = MessageRow['type'];
