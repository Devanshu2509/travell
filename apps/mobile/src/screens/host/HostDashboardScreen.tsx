import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { hostDashboardApi, hostProfileLifecycleApi } from '../../api/hostDashboard';
import type { HostDashboard } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ListItem } from '../../components/ListItem';
import { ProgressBar } from '../../components/ProgressBar';
import { Screen } from '../../components/Screen';
import { Section } from '../../components/Section';
import { StatCard, StatCardSkeleton } from '../../components/StatCard';
import { formatBookingWhen, formatGuests } from '../../lib/booking';
import { formatPrice } from '../../lib/format';
import type { HostStackParamList } from '../../navigation/types';
import { colors, iconSize, spacing, typography } from '../../theme/theme';

type Props = NativeStackScreenProps<HostStackParamList, 'HostDashboard'>;

type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';

const STATUS_META: Record<string, { label: string; tone: Tone; blurb: string }> = {
  DRAFT: {
    label: 'Draft',
    tone: 'neutral',
    blurb: 'Your profile is not visible yet. Finish it to go live.',
  },
  PUBLISHED: {
    label: 'Published',
    tone: 'success',
    blurb: 'You are live and accepting booking requests.',
  },
  PAUSED: {
    label: 'Paused',
    tone: 'warning',
    blurb: 'You are hidden from the marketplace. Resume when you are ready.',
  },
};

/** "1h 20m" — how quickly the host answers requests. */
function formatResponseTime(minutes: number | null): string {
  if (minutes === null) return '—';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

/**
 * The host's home screen: what needs doing today, how the business is going,
 * and one tap to everywhere else.
 */
export function HostDashboardScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [data, setData] = useState<HostDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await hostDashboardApi.get());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load your dashboard.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const runLifecycle = async (label: string, action: () => Promise<unknown>) => {
    setActing(true);
    try {
      await action();
      await load();
    } catch (err) {
      Alert.alert(label, err instanceof ApiError ? err.message : 'Please try again.');
      await load();
    } finally {
      setActing(false);
    }
  };

  const onPublish = () =>
    void runLifecycle('Could not publish', () => hostProfileLifecycleApi.publish());

  const onPause = () =>
    Alert.alert('Pause hosting?', 'You will be hidden from the marketplace until you resume.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Pause',
        onPress: () => void runLifecycle('Could not pause', () => hostProfileLifecycleApi.pause()),
      },
    ]);

  const onResume = () =>
    void runLifecycle('Could not resume', () => hostProfileLifecycleApi.resume());

  const firstName = user?.fullName?.trim().split(/\s+/)[0];

  if (error && !data) {
    return (
      <Screen edges={['top']}>
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn’t load"
          description={error}
          actionLabel="Try again"
          onActionPress={load}
          style={styles.state}
        />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen edges={['top']} scroll>
        <Text style={styles.heading}>Dashboard</Text>
        <View style={styles.grid}>
          {[0, 1, 2, 3].map((i) => (
            <StatCardSkeleton key={i} />
          ))}
        </View>
      </Screen>
    );
  }

  const status = STATUS_META[data.profile.status] ?? STATUS_META.DRAFT!;
  const { completeness } = data.profile;

  return (
    <Screen edges={['top']} scroll>
      <Text style={styles.heading}>{firstName ? `Hi, ${firstName}` : 'Dashboard'}</Text>
      <Text style={styles.subheading}>{data.profile.displayName}</Text>

      {/* Publication status — the single most important thing on this screen. */}
      <Card style={styles.statusCard}>
        <View style={styles.statusRow}>
          <Badge label={status.label} tone={status.tone} />
          {data.profile.isDiscoverable ? (
            <Text style={styles.liveHint}>Visible in Discover</Text>
          ) : null}
        </View>
        <Text style={styles.statusBlurb}>{status.blurb}</Text>

        {!completeness.complete ? (
          <View style={styles.progressWrap}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>Profile completeness</Text>
              <Text style={styles.progressValue}>{completeness.percentage}%</Text>
            </View>
            <ProgressBar value={completeness.percentage / 100} />
          </View>
        ) : null}

        {data.profile.status === 'DRAFT' ? (
          <Button
            title={completeness.complete ? 'Publish profile' : 'Finish your profile'}
            onPress={
              completeness.complete ? onPublish : () => navigation.navigate('HostProfileTab')
            }
            loading={acting}
            style={styles.statusCta}
          />
        ) : null}
        {data.profile.status === 'PUBLISHED' ? (
          <Button
            title="Pause hosting"
            variant="secondary"
            onPress={onPause}
            disabled={acting}
            style={styles.statusCta}
          />
        ) : null}
        {data.profile.status === 'PAUSED' ? (
          <Button
            title="Resume hosting"
            onPress={onResume}
            loading={acting}
            style={styles.statusCta}
          />
        ) : null}
      </Card>

      {/* Outstanding checklist, so "finish your profile" is actionable. */}
      {!completeness.complete ? (
        <Section title="Before you can publish">
          <Card style={styles.checklist}>
            {completeness.missing.map((item) => (
              <View key={item.field} style={styles.checklistRow}>
                <Ionicons name="ellipse-outline" size={iconSize.xs} color={colors.muted} />
                <Text style={styles.checklistText}>{item.hint}</Text>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title="Today">
        <View style={styles.grid}>
          <StatCard
            label="Pending requests"
            value={String(data.bookings.pendingRequests)}
            icon="mail-unread-outline"
            emphasis={data.bookings.pendingRequests > 0}
            onPress={() => navigation.navigate('HostBookingsTab')}
          />
          <StatCard
            label="Today's bookings"
            value={String(data.bookings.today)}
            icon="today-outline"
            onPress={() => navigation.navigate('HostBookingsTab')}
          />
          <StatCard
            label="Upcoming"
            value={String(data.bookings.upcoming)}
            icon="calendar-outline"
            onPress={() => navigation.navigate('HostBookingsTab')}
          />
          <StatCard
            label="Open conversations"
            value={String(data.conversations.active)}
            icon="chatbubbles-outline"
          />
        </View>
      </Section>

      <Section title="Your hosting">
        <View style={styles.grid}>
          <StatCard
            label="Completed trips"
            value={String(data.bookings.completed)}
            icon="checkmark-done-outline"
          />
          <StatCard
            label="Average rating"
            value={data.reviews.averageRating?.toFixed(1) ?? '—'}
            icon="star-outline"
            caption={`${data.reviews.totalReviews} review${data.reviews.totalReviews === 1 ? '' : 's'}`}
            onPress={() => navigation.navigate('HostReviewsTab')}
          />
          <StatCard
            label="Response rate"
            value={
              data.responsiveness.responseRatePercentage === null
                ? '—'
                : `${data.responsiveness.responseRatePercentage}%`
            }
            icon="flash-outline"
            caption={`Avg ${formatResponseTime(data.responsiveness.averageResponseMinutes)}`}
          />
          <StatCard
            label="Completed value"
            value={data.earnings.completedGross ? formatPrice(data.earnings.completedGross) : '—'}
            icon="wallet-outline"
            caption="Gross, before payouts"
          />
        </View>
      </Section>

      {data.upcomingSessions.length > 0 ? (
        <Section title="Upcoming sessions">
          {data.upcomingSessions.map((session) => (
            <Card
              key={session.id}
              style={styles.sessionCard}
              onPress={() => navigation.navigate('HostBookingsTab')}
            >
              <Text style={styles.sessionWhen}>
                {formatBookingWhen(session.startsAt, session.endsAt)}
              </Text>
              <Text style={styles.sessionMeta}>
                {session.reference} · {formatGuests(session.groupSize)}
              </Text>
            </Card>
          ))}
        </Section>
      ) : null}

      <Section title="Quick actions">
        <Card padded={false}>
          <ListItem
            leadingIcon="person-outline"
            title="Edit profile"
            onPress={() => navigation.navigate('HostProfileTab')}
          />
          <ListItem
            leadingIcon="albums-outline"
            title="Manage experiences"
            value={String(data.experiences.total)}
            onPress={() => navigation.navigate('HostExperiencesTab')}
          />
          <ListItem
            leadingIcon="mail-outline"
            title="Booking requests"
            value={
              data.bookings.pendingRequests > 0 ? String(data.bookings.pendingRequests) : undefined
            }
            onPress={() => navigation.navigate('HostBookingsTab')}
          />
          <ListItem
            leadingIcon="star-outline"
            title="Reviews"
            value={String(data.reviews.totalReviews)}
            onPress={() => navigation.navigate('HostReviewsTab')}
          />
          <ListItem
            leadingIcon="settings-outline"
            title="Settings"
            onPress={() => navigation.navigate('HostSettingsTab')}
          />
        </Card>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.h1, color: colors.text },
  subheading: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  state: { marginTop: spacing.xxl },
  statusCard: { marginTop: spacing.lg, gap: spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  liveHint: { ...typography.caption, color: colors.muted },
  statusBlurb: { ...typography.body, color: colors.textSecondary },
  progressWrap: { marginTop: spacing.sm, gap: spacing.xs },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { ...typography.label, color: colors.textSecondary },
  progressValue: { ...typography.label, color: colors.brand },
  statusCta: { marginTop: spacing.md },
  checklist: { gap: spacing.sm, backgroundColor: colors.surfaceAlt },
  checklistRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  checklistText: { ...typography.subhead, color: colors.text, flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  sessionCard: { marginBottom: spacing.sm, gap: 2 },
  sessionWhen: { ...typography.bodyStrong, color: colors.text },
  sessionMeta: { ...typography.caption, color: colors.muted },
});
