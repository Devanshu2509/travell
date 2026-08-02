import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { hostExperiencesApi } from '../../api/hostDashboard';
import type { HostExperience } from '../../api/types';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { Screen } from '../../components/Screen';
import { Skeleton } from '../../components/Skeleton';
import { formatDuration, formatPrice } from '../../lib/format';
import type { NavigationProp } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { colors, iconSize, radius, spacing, typography } from '../../theme/theme';

type HostExperiencesNavigation = NavigationProp<{
  HostExperienceEditor: { id?: string };
}>;

const MAX_EXPERIENCES = 50;

/**
 * The host's portfolio manager.
 *
 * Ordering is done with arrows rather than drag-and-drop: it is precise, needs
 * no gesture library, and the list is short enough that a drag would be fussier
 * than two taps.
 */
export function HostExperiencesScreen() {
  const navigation = useNavigation<HostExperiencesNavigation>();
  const [items, setItems] = useState<HostExperience[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setItems(await hostExperiencesApi.list());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load your experiences.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const run = async (label: string, action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await load();
    } catch (err) {
      Alert.alert(label, err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const move = (index: number, direction: -1 | 1) => {
    if (!items) return;
    const next = [...items];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    setItems(next);
    void run('Could not reorder', () => hostExperiencesApi.reorder(next.map((item) => item.id)));
  };

  const onDelete = (item: HostExperience) =>
    Alert.alert('Delete this experience?', 'It will be removed from your profile.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => void run('Could not delete', () => hostExperiencesApi.remove(item.id)),
      },
    ]);

  if (error && !items) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn’t load"
          description={error}
          actionLabel="Try again"
          onActionPress={load}
        />
      </Screen>
    );
  }

  const atLimit = (items?.length ?? 0) >= MAX_EXPERIENCES;

  return (
    <Screen edges={[]} scroll>
      <Text style={styles.intro}>
        Examples of what you can show people. Travellers read these to understand you — nothing is
        booked against them directly.
      </Text>

      {items === null ? (
        <View>
          {[0, 1, 2].map((i) => (
            <Card key={i} padded={false} style={styles.card}>
              <View style={styles.row}>
                <Skeleton width={88} height={88} radius={0} />
                <View style={styles.rowBody}>
                  <Skeleton width="70%" height={14} />
                  <Skeleton width="45%" height={12} />
                </View>
              </View>
            </Card>
          ))}
        </View>
      ) : items.length === 0 ? (
        <EmptyState
          icon="albums-outline"
          title="No experiences yet"
          description="Add a few examples so travellers can picture a day with you."
          actionLabel="Add your first"
          onActionPress={() => navigation.navigate('HostExperienceEditor', {})}
          style={styles.state}
        />
      ) : (
        items.map((item, index) => (
          <Card key={item.id} padded={false} style={styles.card}>
            <Pressable
              style={styles.row}
              onPress={() => navigation.navigate('HostExperienceEditor', { id: item.id })}
            >
              <Image source={{ uri: item.coverImageUrl }} style={styles.thumb} />
              <View style={styles.rowBody}>
                <Text style={styles.title} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {item.category.name} · {formatDuration(item.durationMinutes)} ·{' '}
                  {formatPrice(item.price)}
                </Text>
                {item.isArchived ? <Badge label="Archived" tone="neutral" /> : null}
              </View>
            </Pressable>

            <View style={styles.actions}>
              <Pressable
                onPress={() => move(index, -1)}
                disabled={index === 0 || busy}
                style={styles.action}
                accessibilityLabel="Move up"
              >
                <Ionicons
                  name="arrow-up"
                  size={iconSize.sm}
                  color={index === 0 ? colors.border : colors.textSecondary}
                />
              </Pressable>
              <Pressable
                onPress={() => move(index, 1)}
                disabled={index === items.length - 1 || busy}
                style={styles.action}
                accessibilityLabel="Move down"
              >
                <Ionicons
                  name="arrow-down"
                  size={iconSize.sm}
                  color={index === items.length - 1 ? colors.border : colors.textSecondary}
                />
              </Pressable>
              <View style={styles.spacer} />
              <Pressable
                onPress={() =>
                  void run('Could not update', () =>
                    item.isArchived
                      ? hostExperiencesApi.restore(item.id)
                      : hostExperiencesApi.archive(item.id),
                  )
                }
                disabled={busy}
                style={styles.action}
              >
                <Text style={styles.actionText}>{item.isArchived ? 'Restore' : 'Archive'}</Text>
              </Pressable>
              <Pressable onPress={() => onDelete(item)} disabled={busy} style={styles.action}>
                <Text style={[styles.actionText, styles.danger]}>Delete</Text>
              </Pressable>
            </View>
          </Card>
        ))
      )}

      {items !== null ? (
        <>
          <Button
            title="Add an experience"
            onPress={() => navigation.navigate('HostExperienceEditor', {})}
            disabled={atLimit}
            style={styles.add}
          />
          <Text style={styles.footnote}>
            {items.length} of {MAX_EXPERIENCES} used
            {atLimit ? " — you've reached the limit." : ''}
          </Text>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.lg },
  state: { marginTop: spacing.xxl },
  card: { marginBottom: spacing.md, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  thumb: { width: 88, height: 88, backgroundColor: colors.surfaceAlt },
  rowBody: { flex: 1, padding: spacing.md, gap: spacing.xs },
  title: { ...typography.bodyStrong, color: colors.text },
  meta: { ...typography.caption, color: colors.muted },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  action: { paddingVertical: spacing.xs, paddingHorizontal: spacing.xs, borderRadius: radius.sm },
  actionText: { ...typography.label, color: colors.textSecondary },
  danger: { color: colors.danger },
  spacer: { flex: 1 },
  add: { marginTop: spacing.md },
  footnote: {
    ...typography.caption,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
});
