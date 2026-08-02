import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Message } from '../api/types';
import { formatMessageTime } from '../lib/chat';
import { colors, radius, spacing, typography } from '../theme/theme';

interface MessageBubbleProps {
  message: Message;
  /** True when the signed-in user wrote it. */
  isOwn: boolean;
  onLongPress?: () => void;
}

/**
 * One message. System messages render as a centred note rather than a bubble —
 * they are part of the same thread, so the client never filters them out, it
 * just gives them their own weight.
 */
export function MessageBubble({ message, isOwn, onLongPress }: MessageBubbleProps) {
  if (message.type === 'SYSTEM') {
    return (
      <View style={styles.systemWrap}>
        <Text style={styles.systemText}>{message.content}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.row, isOwn ? styles.rowOwn : styles.rowOther]}>
      <Pressable
        // Long-press is the edit/delete affordance, and only on your own messages.
        onLongPress={isOwn && !message.isDeleted ? onLongPress : undefined}
        style={[styles.bubble, isOwn ? styles.bubbleOwn : styles.bubbleOther]}
      >
        <Text
          style={[
            styles.text,
            isOwn ? styles.textOwn : styles.textOther,
            message.isDeleted && styles.textDeleted,
          ]}
        >
          {message.content}
        </Text>
        <View style={styles.meta}>
          {message.isEdited ? (
            <Text style={[styles.metaText, isOwn ? styles.metaOwn : styles.metaOther]}>
              edited ·{' '}
            </Text>
          ) : null}
          <Text style={[styles.metaText, isOwn ? styles.metaOwn : styles.metaOther]}>
            {formatMessageTime(message.createdAt)}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

/** The day divider between message groups. */
export function DateSeparator({ label }: { label: string }) {
  return (
    <View style={styles.separator}>
      <View style={styles.separatorLine} />
      <Text style={styles.separatorText}>{label}</Text>
      <View style={styles.separatorLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginBottom: spacing.sm },
  rowOwn: { justifyContent: 'flex-end' },
  rowOther: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
  },
  bubbleOwn: { backgroundColor: colors.brand, borderBottomRightRadius: radius.sm },
  bubbleOther: { backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: radius.sm },
  text: { ...typography.body },
  textOwn: { color: colors.white },
  textOther: { color: colors.text },
  textDeleted: { fontStyle: 'italic', opacity: 0.7 },
  meta: { flexDirection: 'row', alignSelf: 'flex-end', marginTop: 2 },
  metaText: { ...typography.caption, fontSize: 11 },
  metaOwn: { color: 'rgba(255,255,255,0.75)' },
  metaOther: { color: colors.muted },
  // System
  systemWrap: { alignItems: 'center', marginVertical: spacing.sm },
  systemText: {
    ...typography.caption,
    color: colors.muted,
    textAlign: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  // Separator
  separator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginVertical: spacing.md,
  },
  separatorLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  separatorText: { ...typography.caption, color: colors.muted },
});
