import type { Message } from '../api/types';

/** "Today" / "Yesterday" / "Tue 2 Jun" — the label on a date separator. */
export function formatDateSeparator(timestamp: number): string {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

/** "9:04 AM" — the timestamp under a bubble. */
export function formatMessageTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** A rendered row: either a day divider or a message. */
export type ChatRow =
  | { kind: 'separator'; key: string; label: string }
  | { kind: 'message'; key: string; message: Message };

/**
 * Interleave day separators into a chronological message list.
 *
 * Done here rather than in the screen so the rule has one home and the list
 * stays a plain render of whatever this returns.
 */
export function buildChatRows(messages: Message[]): ChatRow[] {
  const rows: ChatRow[] = [];
  let lastDay: string | null = null;

  for (const message of messages) {
    const day = new Date(message.createdAt).toDateString();
    if (day !== lastDay) {
      rows.push({
        kind: 'separator',
        key: `sep-${day}`,
        label: formatDateSeparator(message.createdAt),
      });
      lastDay = day;
    }
    rows.push({ kind: 'message', key: message.id, message });
  }

  return rows;
}
