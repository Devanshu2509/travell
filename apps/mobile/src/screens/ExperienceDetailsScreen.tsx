import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '../api/client';
import { experiencesApi } from '../api/experiences';
import type { ExperienceDetail } from '../api/types';
import { Avatar } from '../components/Avatar';
import { BackButton } from '../components/BackButton';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DetailList } from '../components/DetailList';
import { EmptyState } from '../components/EmptyState';
import { LoadingState } from '../components/LoadingState';
import { Section } from '../components/Section';
import { formatDuration, formatPrice } from '../lib/format';
import type { HomeStackParamList } from '../navigation/types';
import { colors, iconSize, radius, shadows, spacing, typography } from '../theme/theme';

type Props = NativeStackScreenProps<HomeStackParamList, 'ExperienceDetails'>;

const BAR_BASE_HEIGHT = 84;

function Meta({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={iconSize.xs} color={colors.muted} />
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

export function ExperienceDetailsScreen({ route }: Props) {
  const { id } = route.params;
  const insets = useSafeAreaInsets();

  const [experience, setExperience] = useState<ExperienceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      setExperience(await experiencesApi.getById(id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load this experience.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const onBook = () =>
    Alert.alert('Coming soon', 'Booking will be available in the next milestone.');

  const backButton = <BackButton style={[styles.floatingBack, { top: insets.top + spacing.sm }]} />;

  if (loading) {
    return (
      <View style={styles.fill}>
        {backButton}
        <LoadingState label="Loading experience…" />
      </View>
    );
  }

  if (error || !experience) {
    return (
      <View style={[styles.fill, styles.center]}>
        {backButton}
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn’t load"
          description={error ?? 'This experience is unavailable.'}
          actionLabel="Try again"
          onActionPress={load}
        />
      </View>
    );
  }

  const e = experience;

  return (
    <View style={styles.fill}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: BAR_BASE_HEIGHT + insets.bottom + spacing.xl }}
      >
        <Image source={{ uri: e.coverImageUrl }} style={styles.hero} />

        <View style={styles.content}>
          <Badge label={e.category.name} tone="brand" />
          <Text style={styles.title}>{e.title}</Text>
          <View style={styles.metaRow}>
            <Meta icon="location-outline" text={`${e.city}, ${e.country}`} />
            <Meta icon="time-outline" text={formatDuration(e.durationMinutes)} />
            <Meta icon="chatbubble-ellipses-outline" text={e.language} />
          </View>

          {e.galleryImages.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.gallery}
            >
              {e.galleryImages.map((uri, index) => (
                <Image key={`${index}-${uri}`} source={{ uri }} style={styles.galleryImage} />
              ))}
            </ScrollView>
          ) : null}

          <Card style={styles.hostCard}>
            <View style={styles.hostRow}>
              <Avatar name="Local Buddy" size="md" />
              <View style={styles.hostText}>
                <Text style={styles.hostLabel}>Hosted by</Text>
                <Text style={styles.hostName}>A Local Buddy</Text>
              </View>
              <Badge label="Coming soon" tone="neutral" />
            </View>
          </Card>

          {e.fullDescription ? (
            <Section title="About this experience">
              <Text style={styles.body}>{e.fullDescription}</Text>
            </Section>
          ) : null}

          {e.whatsIncluded.length > 0 ? (
            <Section title="What's included">
              <DetailList items={e.whatsIncluded} icon="checkmark-circle" />
            </Section>
          ) : null}

          {e.whatToBring.length > 0 ? (
            <Section title="What to bring">
              <DetailList items={e.whatToBring} icon="ellipse-outline" />
            </Section>
          ) : null}

          {e.meetingPoint ? (
            <Section title="Meeting point">
              <Text style={styles.body}>{e.meetingPoint}</Text>
            </Section>
          ) : null}

          {e.cancellationPolicy ? (
            <Section title="Cancellation policy">
              <Text style={styles.body}>{e.cancellationPolicy}</Text>
            </Section>
          ) : null}

          {e.safetyInformation ? (
            <Section title="Safety information">
              <Text style={styles.body}>{e.safetyInformation}</Text>
            </Section>
          ) : null}
        </View>
      </ScrollView>

      {backButton}

      <View style={[styles.bar, { paddingBottom: insets.bottom + spacing.sm }]}>
        <View style={styles.barPrice}>
          <Text style={styles.barAmount}>{formatPrice(e.price)}</Text>
          <Text style={styles.barPer}>per person</Text>
        </View>
        <View style={styles.barButton}>
          <Button title="Book Experience" onPress={onBook} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center' },
  hero: { width: '100%', height: 300, backgroundColor: colors.surfaceAlt },
  content: { padding: spacing.xl, gap: spacing.md },
  title: { ...typography.h2, color: colors.text, marginTop: spacing.sm },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  metaText: { ...typography.subhead, color: colors.textSecondary },
  gallery: { gap: spacing.sm, paddingVertical: spacing.xs },
  galleryImage: {
    width: 120,
    height: 90,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  hostCard: { marginTop: spacing.xs, marginBottom: spacing.sm },
  hostRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  hostText: { flex: 1 },
  hostLabel: { ...typography.caption, color: colors.muted },
  hostName: { ...typography.bodyStrong, color: colors.text },
  body: { ...typography.body, color: colors.textSecondary },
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
