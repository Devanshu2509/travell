import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ApiError } from '../../api/client';
import { conversationsApi } from '../../api/conversations';
import type { ConversationDetail, Message } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { Avatar } from '../../components/Avatar';
import { Badge } from '../../components/Badge';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { DateSeparator, MessageBubble } from '../../components/MessageBubble';
import { Screen } from '../../components/Screen';
import { BOOKING_STATUS_META, formatBookingWhen } from '../../lib/booking';
import { buildChatRows } from '../../lib/chat';
import type { BookingStatus } from '../../api/types';
import type { ConversationsStackParamList } from '../../navigation/types';
import { colors, iconSize, radius, spacing, typography } from '../../theme/theme';

type Props = NativeStackScreenProps<ConversationsStackParamList, 'Conversation'>;

const MAX_LENGTH = 4000;

/** The booking this conversation belongs to, pinned above the thread. */
function BookingHeader({
  conversation,
  onViewBooking,
}: {
  conversation: ConversationDetail;
  onViewBooking: () => void;
}) {
  const booking = conversation.booking;
  if (!booking) return null;
  const meta = BOOKING_STATUS_META[booking.status as BookingStatus];

  return (
    <Card style={styles.header}>
      <View style={styles.headerTop}>
        <View style={styles.avatars}>
          <Avatar uri={conversation.host.avatarUrl} name={conversation.host.name} size="sm" />
          <View style={styles.avatarOverlap}>
            <Avatar
              uri={conversation.traveller.avatarUrl}
              name={conversation.traveller.name}
              size="sm"
            />
          </View>
        </View>
        <View style={styles.headerText}>
          <Text style={styles.headerNames} numberOfLines={1}>
            {conversation.host.name ?? 'Host'} · {conversation.traveller.name ?? 'Traveller'}
          </Text>
          <Text style={styles.headerReference}>{booking.reference}</Text>
        </View>
        {meta ? <Badge label={meta.label} tone={meta.tone} /> : null}
      </View>

      <Text style={styles.headerWhen}>{formatBookingWhen(booking.startsAt, booking.endsAt)}</Text>

      <Pressable onPress={onViewBooking} style={styles.viewBooking}>
        <Text style={styles.viewBookingText}>View booking</Text>
        <Ionicons name="chevron-forward" size={iconSize.xs} color={colors.brand} />
      </Pressable>
    </Card>
  );
}

export function ConversationScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { user } = useAuth();

  const [conversation, setConversation] = useState<ConversationDetail | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [detail, page] = await Promise.all([
        conversationsApi.getById(id),
        conversationsApi.listMessages(id),
      ]);
      setConversation(detail);
      setMessages(page);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load this conversation.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  // Keep the newest message in view as the thread grows.
  const scrollToEnd = () => scrollRef.current?.scrollToEnd({ animated: true });

  const onSend = async () => {
    const content = draft.trim();
    if (content.length === 0 || sending) return;

    setSending(true);
    try {
      const message = await conversationsApi.sendMessage(id, content);
      setMessages((current) => [...current, message]);
      setDraft('');
      requestAnimationFrame(scrollToEnd);
    } catch (err) {
      Alert.alert('Could not send', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setSending(false);
    }
  };

  const replace = (updated: Message) =>
    setMessages((current) => current.map((m) => (m.id === updated.id ? updated : m)));

  const onEdit = (message: Message) => {
    Alert.prompt?.(
      'Edit message',
      undefined,
      async (text: string) => {
        const content = text?.trim();
        if (!content) return;
        try {
          replace(await conversationsApi.editMessage(message.id, content));
        } catch (err) {
          Alert.alert(
            'Could not edit',
            err instanceof ApiError ? err.message : 'Please try again.',
          );
        }
      },
      'plain-text',
      message.content,
    );
  };

  const onDelete = (message: Message) => {
    Alert.alert('Delete message?', 'It will be replaced with a note that it was deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            replace(await conversationsApi.deleteMessage(message.id));
          } catch (err) {
            Alert.alert(
              'Could not delete',
              err instanceof ApiError ? err.message : 'Please try again.',
            );
          }
        },
      },
    ]);
  };

  const onLongPressOwn = (message: Message) => {
    Alert.alert('Message', undefined, [
      { text: 'Edit', onPress: () => onEdit(message) },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(message) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  if (loading && !conversation) {
    return <LoadingState label="Loading conversation…" />;
  }

  if (error || !conversation) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn’t load"
          description={error ?? 'This conversation is unavailable.'}
          actionLabel="Try again"
          onActionPress={load}
        />
      </Screen>
    );
  }

  const rows = buildChatRows(messages);
  const canSend = conversation.canSendMessages;

  return (
    <KeyboardAvoidingView
      style={styles.fill}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 96 : 0}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        contentContainerStyle={styles.thread}
        onContentSizeChange={scrollToEnd}
      >
        <BookingHeader
          conversation={conversation}
          onViewBooking={() =>
            navigation.navigate('BookingDetails', { id: conversation.bookingId })
          }
        />

        {conversation.booking?.status === 'COMPLETED' ? (
          <Card style={styles.reviewBanner}>
            <Text style={styles.reviewBannerText}>You can now review your host.</Text>
          </Card>
        ) : null}

        {rows.map((row) =>
          row.kind === 'separator' ? (
            <DateSeparator key={row.key} label={row.label} />
          ) : (
            <MessageBubble
              key={row.key}
              message={row.message}
              isOwn={row.message.senderId === user?.id}
              onLongPress={() => onLongPressOwn(row.message)}
            />
          ),
        )}
      </ScrollView>

      {canSend ? (
        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder="Message…"
            placeholderTextColor={colors.muted}
            multiline
            maxLength={MAX_LENGTH}
          />
          <Pressable
            onPress={onSend}
            disabled={draft.trim().length === 0 || sending}
            style={[styles.send, (draft.trim().length === 0 || sending) && styles.sendDisabled]}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            <Ionicons name="arrow-up" size={iconSize.sm} color={colors.white} />
          </Pressable>
        </View>
      ) : (
        <View style={styles.closedBar}>
          <Text style={styles.closedText}>This conversation is closed.</Text>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  thread: { padding: spacing.lg, paddingBottom: spacing.xl },
  // Header
  header: { marginBottom: spacing.lg, gap: spacing.sm },
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatars: { flexDirection: 'row', alignItems: 'center' },
  avatarOverlap: { marginLeft: -spacing.sm },
  headerText: { flex: 1 },
  headerNames: { ...typography.bodyStrong, color: colors.text },
  headerReference: { ...typography.caption, color: colors.muted },
  headerWhen: { ...typography.subhead, color: colors.textSecondary },
  viewBooking: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  viewBookingText: { ...typography.label, color: colors.brand },
  reviewBanner: { marginBottom: spacing.md, backgroundColor: colors.brandSoft },
  reviewBannerText: { ...typography.subhead, color: colors.brandDark },
  // Input
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceAlt,
    color: colors.text,
    ...typography.body,
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.4 },
  closedBar: {
    padding: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  closedText: { ...typography.subhead, color: colors.muted },
});
