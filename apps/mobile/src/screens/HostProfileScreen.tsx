import { Ionicons } from '@expo/vector-icons';
import type { NavigationProp, RouteProp } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '../api/client';
import { hostsApi } from '../api/hosts';
import { reviewsApi } from '../api/reviews';
import type { HostProfile, HostReviews } from '../api/types';
import { Avatar } from '../components/Avatar';
import { BackButton } from '../components/BackButton';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { ExperienceRow } from '../components/ExperienceCard';
import { ReviewCard } from '../components/ReviewCard';
import { StarRating } from '../components/StarRating';
import { LoadingState } from '../components/LoadingState';
import { Section } from '../components/Section';
import { formatPrice } from '../lib/format';
import { colors, iconSize, radius, shadows, spacing, typography } from '../theme/theme';

// Decoupled from a specific stack so the same screen works in both the Home and
// Discover stacks (both register `HostProfile` and `BookingRequest`).
type Props = { route: RouteProp<{ HostProfile: { id: string } }, 'HostProfile'> };

type BookingNavigation = NavigationProp<{
  BookingRequest: { hostId: string; hostName: string };
}>;

const BAR_BASE_HEIGHT = 84;

/** A row of pill badges for a list of short labels (specialties, languages, cities). */
function PillRow({ items, tone }: { items: string[]; tone: 'brand' | 'neutral' }) {
  return (
    <View style={styles.pills}>
      {items.map((label) => (
        <Badge key={label} label={label} tone={tone} />
      ))}
    </View>
  );
}

export function HostProfileScreen({ route }: Props) {
  const { id } = route.params;
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<BookingNavigation>();

  const [host, setHost] = useState<HostProfile | null>(null);
  const [reviews, setReviews] = useState<HostReviews | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const [profile, hostReviews] = await Promise.all([
        hostsApi.getById(id),
        // Reputation lives in the Trust domain, so it is fetched alongside.
        reviewsApi.listForHost(id).catch(() => null),
      ]);
      setHost(profile);
      setReviews(hostReviews);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load this host.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const onBook = () => {
    if (!host) return;
    navigation.navigate('BookingRequest', { hostId: host.id, hostName: host.displayName });
  };

  const backButton = <BackButton style={[styles.floatingBack, { top: insets.top + spacing.sm }]} />;

  if (loading) {
    return (
      <View style={styles.fill}>
        {backButton}
        <LoadingState label="Loading host…" />
      </View>
    );
  }

  if (error || !host) {
    return (
      <View style={[styles.fill, styles.center]}>
        {backButton}
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn’t load"
          description={error ?? 'This host is unavailable.'}
          actionLabel="Try again"
          onActionPress={load}
        />
      </View>
    );
  }

  const h = host;
  const specialtyNames = h.specialties.map((s) => s.name);

  return (
    <View style={styles.fill}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: BAR_BASE_HEIGHT + insets.bottom + spacing.xl }}
      >
        {/* Hero */}
        <Image source={{ uri: h.heroImageUrl }} style={styles.hero} />

        <View style={styles.content}>
          <View style={styles.identity}>
            <Avatar uri={h.avatarUrl} name={h.displayName} size="xl" />
            <View style={styles.identityText}>
              <Text style={styles.name}>{h.displayName}</Text>
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={iconSize.xs} color={colors.muted} />
                <Text style={styles.metaText}>
                  {h.primaryCity}
                  {h.country ? `, ${h.country}` : ''}
                </Text>
              </View>
            </View>
          </View>
          <Text style={styles.headline}>{h.headline}</Text>

          {/* About Host */}
          {h.bio ? (
            <Section title="About the host">
              <Text style={styles.body}>{h.bio}</Text>
            </Section>
          ) : null}

          {/* Languages */}
          {h.languages.length > 0 ? (
            <Section title="Languages">
              <PillRow items={h.languages} tone="neutral" />
            </Section>
          ) : null}

          {/* Cities */}
          {h.cities.length > 0 ? (
            <Section title="Where they host">
              <PillRow items={h.cities} tone="neutral" />
            </Section>
          ) : null}

          {/* Specialties */}
          {specialtyNames.length > 0 ? (
            <Section title="Specialties">
              <PillRow items={specialtyNames} tone="brand" />
            </Section>
          ) : null}

          {/* Example Experiences (portfolio) */}
          {h.exampleExperiences.length > 0 ? (
            <Section title="Example experiences" subtitle="A few things this host has done before">
              {h.exampleExperiences.map((experience) => (
                <View key={experience.id} style={styles.rowGap}>
                  <ExperienceRow experience={experience} />
                </View>
              ))}
            </Section>
          ) : null}

          {/* Gallery */}
          {h.galleryImages.length > 0 ? (
            <Section title="Gallery">
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.gallery}
              >
                {h.galleryImages.map((uri, index) => (
                  <Image key={`${index}-${uri}`} source={{ uri }} style={styles.galleryImage} />
                ))}
              </ScrollView>
            </Section>
          ) : null}

          {/* Reputation, computed from this host's visible reviews */}
          <Section title="Reviews">
            {reviews && reviews.summary.totalReviews > 0 ? (
              <>
                <Card style={styles.reputation}>
                  <View style={styles.reputationRow}>
                    <Text style={styles.reputationScore}>
                      {reviews.summary.averageRating?.toFixed(1)}
                    </Text>
                    <View style={styles.reputationMeta}>
                      <StarRating
                        value={Math.round(reviews.summary.averageRating ?? 0)}
                        size="sm"
                      />
                      <Text style={styles.reputationCount}>
                        {reviews.summary.totalReviews} review
                        {reviews.summary.totalReviews === 1 ? '' : 's'}
                        {reviews.summary.recommendationPercentage !== null
                          ? ` · ${reviews.summary.recommendationPercentage}% would book again`
                          : ''}
                      </Text>
                    </View>
                  </View>
                </Card>
                {reviews.reviews.map((review) => (
                  <ReviewCard key={review.id} review={review} />
                ))}
              </>
            ) : (
              <Card style={styles.placeholder}>
                <Text style={styles.placeholderText}>
                  No reviews yet — be the first to book this host.
                </Text>
              </Card>
            )}
          </Section>

          {/* Pricing placeholder */}
          <Section title="Pricing">
            <Card style={styles.placeholder}>
              <Text style={styles.placeholderText}>
                {h.fromPrice
                  ? `Trips start from ${formatPrice(h.fromPrice)}. Detailed rates are coming soon.`
                  : 'Pricing options are coming soon.'}
              </Text>
            </Card>
          </Section>
        </View>
      </ScrollView>

      {backButton}

      {/* Sticky Book Host bar */}
      <View style={[styles.bar, { paddingBottom: insets.bottom + spacing.sm }]}>
        <View style={styles.barPrice}>
          {h.fromPrice ? (
            <>
              <Text style={styles.barAmount}>{formatPrice(h.fromPrice)}</Text>
              <Text style={styles.barPer}>starting from</Text>
            </>
          ) : (
            <Text style={styles.barAmount}>Get in touch</Text>
          )}
        </View>
        <View style={styles.barButton}>
          <Button title="Book Host" onPress={onBook} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  hero: { width: '100%', height: 280, backgroundColor: colors.surfaceAlt },
  content: { padding: spacing.xl, gap: spacing.md },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: -spacing.xxl,
  },
  identityText: { flex: 1, paddingTop: spacing.xl },
  name: { ...typography.h2, color: colors.text },
  headline: { ...typography.body, color: colors.textSecondary },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  metaText: { ...typography.subhead, color: colors.textSecondary },
  body: { ...typography.body, color: colors.textSecondary },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  rowGap: { marginBottom: spacing.md },
  gallery: { gap: spacing.sm, paddingVertical: spacing.xs },
  galleryImage: {
    width: 120,
    height: 90,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  placeholder: { backgroundColor: colors.surfaceAlt },
  reputation: { marginBottom: spacing.md },
  reputationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  reputationScore: { ...typography.h1, color: colors.text },
  reputationMeta: { flex: 1, gap: spacing.xs },
  reputationCount: { ...typography.caption, color: colors.muted },
  placeholderText: { ...typography.subhead, color: colors.textSecondary },
  floatingBack: { position: 'absolute', left: spacing.lg, zIndex: 10 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    ...shadows.lg,
  },
  barPrice: { justifyContent: 'center' },
  barAmount: { ...typography.h3, color: colors.text },
  barPer: { ...typography.caption, color: colors.muted },
  barButton: { flex: 1 },
});
