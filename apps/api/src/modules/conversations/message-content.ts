/** What a deleted message shows in place of its content. */
export const DELETED_MESSAGE_PLACEHOLDER = 'This message was deleted.';

export const MESSAGE_MAX_LENGTH = 4000;

export interface ContentResult {
  ok: boolean;
  value: string;
  error?: string;
}

/**
 * Normalise and check a text message.
 *
 * Trimming happens before the emptiness check, so whitespace alone is rejected
 * rather than stored as a blank bubble. Kept pure so both send and edit apply
 * exactly the same rule.
 */
export function normaliseMessageContent(raw: unknown): ContentResult {
  if (typeof raw !== 'string') {
    return { ok: false, value: '', error: 'Message content must be text.' };
  }
  const value = raw.trim();
  if (value.length === 0) {
    return { ok: false, value, error: 'Message cannot be empty.' };
  }
  if (value.length > MESSAGE_MAX_LENGTH) {
    return {
      ok: false,
      value,
      error: `Message cannot exceed ${MESSAGE_MAX_LENGTH} characters.`,
    };
  }
  return { ok: true, value };
}

/** The content a reader should see — deleted messages never leak their original text. */
export function visibleContent(content: string, deletedAt: number | null): string {
  return deletedAt === null ? content : DELETED_MESSAGE_PLACEHOLDER;
}
