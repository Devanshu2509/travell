import { StyleSheet, Text, View } from 'react-native';

import type { Review } from '../api/types';
import { colors, radius, spacing, typography } from '../theme/theme';
import { Avatar } from './Avatar';
import { Card } from './Card';
import { StarRating } from './StarRating';

/** "2 Jun 2026" — reviews are dated, not relative; they age. */
function formatReviewDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * One review and the host's reply, as shown on a host profile.
 *
 * The reply is nested inside the card rather than listed separately, because a
 * response only means anything next to what it answers.
 */
export function ReviewCard({ review }: { review: Review }) {
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Avatar uri={review.traveller.avatarUrl} name={review.traveller.name} size="sm" />
        <View style={styles.headerText}>
          <Text style={styles.name} numberOfLines={1}>
            {review.traveller.name ?? 'Traveller'}
          </Text>
          <Text style={styles.date}>
            {formatReviewDate(review.createdAt)}
            {review.editedAt ? ' · edited' : ''}
          </Text>
        </View>
        <StarRating value={review.overallRating} size="sm" />
      </View>

      {review.reviewText ? <Text style={styles.body}>{review.reviewText}</Text> : null}

      {review.wouldBookAgain === true ? (
        <Text style={styles.recommend}>Would book again</Text>
      ) : null}

      {review.reply ? (
        <View style={styles.reply}>
          <Text style={styles.replyLabel}>Response from the host</Text>
          <Text style={styles.replyText}>{review.reply.reply}</Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1 },
  name: { ...typography.bodyStrong, color: colors.text },
  date: { ...typography.caption, color: colors.muted },
  body: { ...typography.body, color: colors.textSecondary },
  recommend: { ...typography.caption, color: colors.brand, fontWeight: '600' },
  reply: {
    marginTop: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    gap: spacing.xs,
  },
  replyLabel: { ...typography.label, color: colors.textSecondary },
  replyText: { ...typography.body, color: colors.text },
});
