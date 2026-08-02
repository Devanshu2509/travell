import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { conversationsApi } from '../../api/conversations';
import type { ConversationSummary } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { Avatar } from '../../components/Avatar';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { Screen } from '../../components/Screen';
import { Skeleton } from '../../components/Skeleton';
import { formatDateSeparator } from '../../lib/chat';
import type { ConversationsStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme/theme';

type Props = NativeStackScreenProps<ConversationsStackParamList, 'ConversationList'>;

function ConversationRow({
  conversation,
  isHost,
  onPress,
}: {
  conversation: ConversationSummary;
  isHost: boolean;
  onPress: () => void;
}) {
  // You see the other party, whichever side of the booking you're on.
  const other = isHost ? conversation.traveller : conversation.host;
  const preview = conversation.lastMessage;

  return (
    <Card onPress={onPress} style={styles.row}>
      <View style={styles.rowInner}>
        <Avatar uri={other.avatarUrl} name={other.name} size="md" />
        <View style={styles.rowBody}>
          <View style={styles.rowHeader}>
            <Text style={styles.name} numberOfLines={1}>
              {other.name ?? (isHost ? 'Traveller' : 'Host')}
            </Text>
            {conversation.lastMessageAt ? (
              <Text style={styles.time}>{formatDateSeparator(conversation.lastMessageAt)}</Text>
            ) : null}
          </View>
          <Text style={styles.preview} numberOfLines={1}>
            {preview ? preview.content : 'No messages yet'}
          </Text>
          {conversation.booking ? (
            <Text style={styles.reference}>{conversation.booking.reference}</Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

export function ConversationListScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<ConversationSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setConversations(await conversationsApi.list());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load your messages.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen edges={['top']} scroll>
      <Text style={styles.heading}>Messages</Text>

      {error && !conversations ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn’t load"
          description={error}
          actionLabel="Try again"
          onActionPress={load}
          style={styles.state}
        />
      ) : conversations === null ? (
        <View>
          {[0, 1, 2].map((i) => (
            <Card key={i} style={styles.row}>
              <View style={styles.rowInner}>
                <Skeleton width={48} height={48} radius={24} />
                <View style={styles.rowBody}>
                  <Skeleton width="50%" height={14} />
                  <Skeleton width="80%" height={12} />
                </View>
              </View>
            </Card>
          ))}
        </View>
      ) : conversations.length === 0 ? (
        <EmptyState
          icon="chatbubble-ellipses-outline"
          title="No conversations yet"
          description="Once a booking is confirmed, you and your host can chat here."
          style={styles.state}
        />
      ) : (
        conversations.map((conversation) => (
          <ConversationRow
            key={conversation.id}
            conversation={conversation}
            isHost={conversation.host.id === user?.id}
            onPress={() => navigation.navigate('Conversation', { id: conversation.id })}
          />
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.h1, color: colors.text, marginBottom: spacing.lg },
  row: { marginBottom: spacing.md },
  rowInner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowBody: { flex: 1, gap: 2 },
  rowHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { ...typography.bodyStrong, color: colors.text, flexShrink: 1 },
  time: { ...typography.caption, color: colors.muted },
  preview: { ...typography.subhead, color: colors.textSecondary },
  reference: { ...typography.caption, color: colors.muted },
  state: { marginTop: spacing.xxl },
});
