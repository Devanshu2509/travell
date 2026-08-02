import type { RouteProp } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { bookingsApi } from '../../api/bookings';
import { reviewsApi } from '../../api/reviews';
import type { BookingDetail, Review } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { Screen } from '../../components/Screen';
import { Section } from '../../components/Section';
import { StarRating } from '../../components/StarRating';
import { TextField } from '../../components/TextField';
import { colors, spacing, typography } from '../../theme/theme';

type Props = { route: RouteProp<{ Review: { bookingId: string } }, 'Review'> };

const TEXT_MAX = 3000;

const CATEGORIES = [
  { key: 'communicationRating', label: 'Communication' },
  { key: 'friendlinessRating', label: 'Friendliness' },
  { key: 'knowledgeRating', label: 'Local knowledge' },
  { key: 'punctualityRating', label: 'Punctuality' },
] as const;

type CategoryKey = (typeof CATEGORIES)[number]['key'];

/**
 * Leave or revise a review of the host.
 *
 * Only the overall rating is required — a traveller who can't judge punctuality
 * shouldn't have to invent a score, and forcing one would quietly corrupt the
 * category averages.
 */
export function ReviewScreen({ route }: Props) {
  const { bookingId } = route.params;
  const navigation = useNavigation();

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [existing, setExisting] = useState<Review | null>(null);
  const [overall, setOverall] = useState<number | null>(null);
  const [categories, setCategories] = useState<Partial<Record<CategoryKey, number>>>({});
  const [reviewText, setReviewText] = useState('');
  const [wouldBookAgain, setWouldBookAgain] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const detail = await bookingsApi.getById(bookingId);
      setBooking(detail);

      // An existing review means we're editing, so prefill from it.
      if (detail.reviewSubmitted) {
        const mine = await reviewsApi.listMine();
        const found = mine.find((review) => review.bookingId === bookingId) ?? null;
        setExisting(found);
        if (found) {
          setOverall(found.overallRating);
          setCategories({
            communicationRating: found.communicationRating ?? undefined,
            friendlinessRating: found.friendlinessRating ?? undefined,
            knowledgeRating: found.knowledgeRating ?? undefined,
            punctualityRating: found.punctualityRating ?? undefined,
          });
          setReviewText(found.reviewText ?? '');
          setWouldBookAgain(found.wouldBookAgain ?? true);
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load this booking.');
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    void load();
  }, [load]);

  const onSubmit = async () => {
    if (overall === null) {
      Alert.alert('Add a rating', 'Please give your host an overall rating.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        overallRating: overall,
        ...categories,
        reviewText: reviewText.trim() || undefined,
        wouldBookAgain,
      };
      if (existing) {
        await reviewsApi.update(existing.id, payload);
      } else {
        await reviewsApi.create({ bookingId, ...payload });
      }
      Alert.alert(
        existing ? 'Review updated' : 'Thanks for your review',
        existing
          ? 'Your review has been updated.'
          : 'Your host will be able to read and reply to it.',
        [{ text: 'Done', onPress: () => navigation.goBack() }],
      );
    } catch (err) {
      Alert.alert('Could not save', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !booking) {
    return <LoadingState label="Loading…" />;
  }

  if (error || !booking) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon="star-outline"
          title="Review unavailable"
          description={error ?? 'This booking cannot be reviewed.'}
          actionLabel="Try again"
          onActionPress={load}
        />
      </Screen>
    );
  }

  const locked = existing !== null && !existing.canEdit;

  return (
    <Screen edges={[]} scroll>
      <Text style={styles.heading}>{existing ? 'Edit your review' : 'Review your host'}</Text>

      <Card style={styles.hostCard}>
        <View style={styles.hostRow}>
          <Avatar uri={booking.host.avatarUrl} name={booking.host.name} size="md" />
          <View style={styles.hostText}>
            <Text style={styles.hostLabel}>Your host</Text>
            <Text style={styles.hostName}>{booking.host.name ?? 'Host'}</Text>
          </View>
        </View>
      </Card>

      {locked ? (
        <Card style={styles.lockedCard}>
          <Text style={styles.lockedText}>
            This review can no longer be edited — the 48-hour window has closed.
          </Text>
        </Card>
      ) : null}

      <Section title="Overall">
        <StarRating value={overall} onChange={locked ? undefined : setOverall} size="lg" />
      </Section>

      <Section title="How did they do?" subtitle="Optional — skip anything you can't judge">
        {CATEGORIES.map((category) => (
          <View key={category.key} style={styles.category}>
            <StarRating
              label={category.label}
              value={categories[category.key] ?? null}
              onChange={
                locked
                  ? undefined
                  : (value) => setCategories((current) => ({ ...current, [category.key]: value }))
              }
            />
          </View>
        ))}
      </Section>

      <Section title="Would you book them again?">
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>
            {wouldBookAgain ? 'Yes, definitely' : 'Not this time'}
          </Text>
          <Switch value={wouldBookAgain} onValueChange={setWouldBookAgain} disabled={locked} />
        </View>
      </Section>

      <Section title="Tell others about it" subtitle="Optional">
        <TextField
          value={reviewText}
          onChangeText={setReviewText}
          placeholder="What made this experience memorable?"
          multiline
          numberOfLines={6}
          maxLength={TEXT_MAX}
          editable={!locked}
          style={styles.multiline}
        />
        <Text style={styles.counter}>
          {reviewText.length}/{TEXT_MAX}
        </Text>
      </Section>

      {!locked ? (
        <Button
          title={existing ? 'Save changes' : 'Submit review'}
          onPress={onSubmit}
          loading={submitting}
          style={styles.submit}
        />
      ) : null}
      {existing && existing.canEdit ? (
        <Text style={styles.footnote}>You can edit this review for 48 hours after posting.</Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.h1, color: colors.text },
  hostCard: { marginTop: spacing.lg },
  hostRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  hostText: { flex: 1 },
  hostLabel: { ...typography.caption, color: colors.muted },
  hostName: { ...typography.bodyStrong, color: colors.text },
  lockedCard: { marginTop: spacing.md, backgroundColor: colors.surfaceAlt },
  lockedText: { ...typography.subhead, color: colors.textSecondary },
  category: { marginBottom: spacing.md },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { ...typography.body, color: colors.text },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  counter: { ...typography.caption, color: colors.muted, alignSelf: 'flex-end' },
  submit: { marginTop: spacing.xl },
  footnote: {
    ...typography.caption,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
});
