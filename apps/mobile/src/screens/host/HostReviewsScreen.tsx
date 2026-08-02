import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { hostProfileApi } from '../../api/hostProfile';
import { reviewsApi } from '../../api/reviews';
import type { HostReviews, Review } from '../../api/types';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ReviewCard } from '../../components/ReviewCard';
import { Screen } from '../../components/Screen';
import { Section } from '../../components/Section';
import { Skeleton } from '../../components/Skeleton';
import { StarRating } from '../../components/StarRating';
import { colors, spacing, typography } from '../../theme/theme';

/** Category names as travellers rated them. */
const CATEGORIES = [
  ['communication', 'Communication'],
  ['friendliness', 'Friendliness'],
  ['knowledge', 'Local knowledge'],
  ['punctuality', 'Punctuality'],
] as const;

/**
 * The host's own reviews, with the ability to reply.
 *
 * Read-only over the Trust domain — no review logic lives here, this is the
 * management view of reputation the host has already earned.
 */
export function HostReviewsScreen() {
  const [data, setData] = useState<HostReviews | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [replying, setReplying] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const profile = await hostProfileApi.getMine();
      setData(await reviewsApi.listForHost(profile.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load your reviews.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onReply = (review: Review) => {
    Alert.prompt?.(
      'Reply to this review',
      'Travellers will see your response publicly. You can reply once.',
      async (text: string) => {
        const reply = text?.trim();
        if (!reply) return;
        setReplying(true);
        try {
          await reviewsApi.reply(review.id, reply);
          await load();
        } catch (err) {
          Alert.alert(
            'Could not reply',
            err instanceof ApiError ? err.message : 'Please try again.',
          );
        } finally {
          setReplying(false);
        }
      },
      'plain-text',
    );
  };

  if (error && !data) {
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

  if (!data) {
    return (
      <Screen edges={[]} scroll>
        <Card style={styles.summary}>
          <Skeleton width="40%" height={28} />
          <Skeleton width="70%" height={12} />
        </Card>
      </Screen>
    );
  }

  const { summary, reviews } = data;

  if (summary.totalReviews === 0) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon="star-outline"
          title="No reviews yet"
          description="Once travellers complete a trip with you, their reviews appear here."
        />
      </Screen>
    );
  }

  return (
    <Screen edges={[]} scroll>
      <Card style={styles.summary}>
        <View style={styles.summaryRow}>
          <Text style={styles.score}>{summary.averageRating?.toFixed(1)}</Text>
          <View style={styles.summaryMeta}>
            <StarRating value={Math.round(summary.averageRating ?? 0)} size="sm" />
            <Text style={styles.count}>
              {summary.totalReviews} review{summary.totalReviews === 1 ? '' : 's'}
              {summary.recommendationPercentage !== null
                ? ` · ${summary.recommendationPercentage}% would book again`
                : ''}
            </Text>
          </View>
        </View>
      </Card>

      <Section title="How you're rated">
        <Card style={styles.categories}>
          {CATEGORIES.map(([key, label]) => {
            const value = summary.categoryAverages[key];
            return (
              <View key={key} style={styles.categoryRow}>
                <Text style={styles.categoryLabel}>{label}</Text>
                <Text style={styles.categoryValue}>{value === null ? '—' : value.toFixed(1)}</Text>
              </View>
            );
          })}
        </Card>
      </Section>

      <Section title="Reviews">
        {reviews.map((review) => (
          <View key={review.id}>
            <ReviewCard review={review} />
            {!review.reply ? (
              <Button
                title="Reply"
                variant="secondary"
                onPress={() => onReply(review)}
                disabled={replying}
                style={styles.replyCta}
              />
            ) : null}
          </View>
        ))}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: spacing.sm },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  score: { ...typography.h1, color: colors.text },
  summaryMeta: { flex: 1, gap: spacing.xs },
  count: { ...typography.caption, color: colors.muted },
  categories: { gap: spacing.sm },
  categoryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  categoryLabel: { ...typography.body, color: colors.textSecondary },
  categoryValue: { ...typography.bodyStrong, color: colors.text },
  replyCta: { marginTop: -spacing.xs, marginBottom: spacing.md },
});
