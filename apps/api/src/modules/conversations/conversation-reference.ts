import { REFERENCE_SEQUENCES, formatReference } from '../../common/reference/reference';

/** Sequence backing the counter portion of a conversation reference. */
export const CONVERSATION_REFERENCE_SEQUENCE = REFERENCE_SEQUENCES.CHAT;

/** A human-quotable conversation reference: `TRV-CHAT-20260801-000001`. */
export function formatConversationReference(sequenceValue: number, now: Date = new Date()): string {
  return formatReference('CHAT', sequenceValue, now);
}
