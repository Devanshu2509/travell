import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { hostProfileApi } from '../../api/hostProfile';
import { localBuddyApi } from '../../api/localBuddy';
import type { HostApplication, HostApplicationStatus, MyHostProfile } from '../../api/types';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { Screen } from '../../components/Screen';
import { Section } from '../../components/Section';
import type { ProfileStackParamList } from '../../navigation/types';
import { colors, iconSize, radius, spacing, typography } from '../../theme/theme';

type Props = NativeStackScreenProps<ProfileStackParamList, 'LocalBuddyHub'>;

type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';

const STATUS_META: Record<
  Exclude<HostApplicationStatus, 'NOT_STARTED'>,
  { label: string; tone: Tone; icon: keyof typeof Ionicons.glyphMap; title: string; body: string }
> = {
  DRAFT: {
    label: 'Draft',
    tone: 'neutral',
    icon: 'create-outline',
    title: 'Continue your application',
    body: 'You haven’t finished yet — pick up where you left off.',
  },
  SUBMITTED: {
    label: 'Submitted',
    tone: 'brand',
    icon: 'paper-plane-outline',
    title: 'Application submitted',
    body: 'We’ve received your application. Hang tight while our team reviews it.',
  },
  UNDER_REVIEW: {
    label: 'Under review',
    tone: 'brand',
    icon: 'search-outline',
    title: 'Under review',
    body: 'Our team is reviewing your application right now.',
  },
  CHANGES_REQUESTED: {
    label: 'Changes requested',
    tone: 'warning',
    icon: 'alert-circle-outline',
    title: 'A few changes needed',
    body: 'Please update the details below and resubmit your application.',
  },
  APPROVED: {
    label: 'Approved',
    tone: 'success',
    icon: 'checkmark-circle-outline',
    title: 'You’re approved! 🎉',
    body: 'Welcome aboard — set up your public profile so travellers can find you.',
  },
  REJECTED: {
    label: 'Not approved',
    tone: 'danger',
    icon: 'close-circle-outline',
    title: 'Application not approved',
    body: 'Thanks for applying. See the reason below.',
  },
};

const EVENT_LABELS: Record<string, string> = {
  STARTED: 'Application started',
  SUBMITTED: 'Submitted for review',
  RESUBMITTED: 'Resubmitted for review',
  REVIEW_STARTED: 'Review started',
  CHANGES_REQUESTED: 'Changes requested',
  APPROVED: 'Approved',
  REJECTED: 'Not approved',
};

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function IntroView({ onStart, starting }: { onStart: () => void; starting: boolean }) {
  const benefits: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
    { icon: 'earth-outline', text: 'Share the city you love with curious travelers' },
    { icon: 'sparkles-outline', text: 'Host experiences on your own terms' },
    { icon: 'wallet-outline', text: 'Earn on your schedule' },
  ];
  return (
    <>
      <View style={styles.introHeader}>
        <View style={styles.introIcon}>
          <Ionicons name="compass" size={iconSize.xl} color={colors.white} />
        </View>
        <Text style={styles.introTitle}>Become a Local Buddy</Text>
        <Text style={styles.introBody}>
          Turn your local knowledge into unforgettable experiences for travelers.
        </Text>
      </View>

      <Card style={styles.card}>
        {benefits.map((b) => (
          <View key={b.text} style={styles.benefitRow}>
            <Ionicons name={b.icon} size={iconSize.sm} color={colors.brand} />
            <Text style={styles.benefitText}>{b.text}</Text>
          </View>
        ))}
      </Card>

      <View style={styles.reviewTimeRow}>
        <Ionicons name="time-outline" size={iconSize.sm} color={colors.muted} />
        <Text style={styles.reviewTime}>Applications are usually reviewed within 3–5 days.</Text>
      </View>

      <Button title="Start application" onPress={onStart} loading={starting} style={styles.cta} />
    </>
  );
}

function Timeline({ application }: { application: HostApplication }) {
  if (application.timeline.length === 0) return null;
  return (
    <Section title="Timeline">
      <Card>
        {application.timeline.map((entry, i) => (
          <View key={`${entry.type}-${i}`} style={styles.timelineRow}>
            <View style={styles.timelineDot} />
            <View style={styles.timelineText}>
              <Text style={styles.timelineLabel}>{EVENT_LABELS[entry.type] ?? entry.type}</Text>
              {entry.message ? <Text style={styles.timelineMessage}>{entry.message}</Text> : null}
            </View>
            <Text style={styles.timelineDate}>{formatDate(entry.createdAt)}</Text>
          </View>
        ))}
      </Card>
    </Section>
  );
}

/**
 * The approved host's next step: complete and publish their public profile.
 * This is what turns an approval into marketplace visibility.
 */
function PublicProfileCard({
  profile,
  onManage,
}: {
  profile: MyHostProfile;
  onManage: () => void;
}) {
  const published = profile.status === 'PUBLISHED';
  return (
    <Section title="Your public profile">
      <Card style={styles.card}>
        <Badge label={published ? 'Published' : 'Draft'} tone={published ? 'success' : 'neutral'} />
        <Text style={styles.statusTitle}>
          {published ? 'Live in the marketplace' : 'Not visible yet'}
        </Text>
        <Text style={styles.statusBody}>
          {published
            ? 'Travellers can discover your profile. You can keep editing it any time.'
            : 'Finish your profile and publish it so travellers can find you.'}
        </Text>
        <Button
          title={published ? 'Edit profile' : 'Complete & publish'}
          onPress={onManage}
          style={styles.cardCta}
        />
      </Card>
    </Section>
  );
}

function DashboardView({
  application,
  hostProfile,
  onContinue,
  onManageProfile,
  onViewRequests,
}: {
  application: HostApplication;
  hostProfile: MyHostProfile | null;
  onContinue: () => void;
  onManageProfile: () => void;
  onViewRequests: () => void;
}) {
  const status = application.status as Exclude<HostApplicationStatus, 'NOT_STARTED'>;
  const meta = STATUS_META[status];
  const canContinue = status === 'DRAFT';
  const canResubmit = status === 'CHANGES_REQUESTED';

  return (
    <>
      <Text style={styles.heading}>Local Buddy</Text>

      <Card style={styles.card}>
        <Badge label={meta.label} tone={meta.tone} />
        <Text style={styles.statusTitle}>{meta.title}</Text>
        <Text style={styles.statusBody}>{meta.body}</Text>

        {canResubmit && application.reviewComment ? (
          <View style={styles.comment}>
            <Text style={styles.commentLabel}>Reviewer comment</Text>
            <Text style={styles.commentText}>{application.reviewComment}</Text>
          </View>
        ) : null}

        {status === 'REJECTED' && application.decisionReason ? (
          <View style={styles.comment}>
            <Text style={styles.commentLabel}>Reason</Text>
            <Text style={styles.commentText}>{application.decisionReason}</Text>
          </View>
        ) : null}

        {canContinue ? (
          <Button title="Continue application" onPress={onContinue} style={styles.cardCta} />
        ) : null}
        {canResubmit ? (
          <Button title="Edit & resubmit" onPress={onContinue} style={styles.cardCta} />
        ) : null}
      </Card>

      {hostProfile ? (
        <>
          <PublicProfileCard profile={hostProfile} onManage={onManageProfile} />
          <Section title="Booking requests">
            <Card style={styles.card}>
              <Text style={styles.statusBody}>
                Travellers can request you once your profile is published. Review and respond to
                them here.
              </Text>
              <Button title="View requests" onPress={onViewRequests} style={styles.cardCta} />
            </Card>
          </Section>
        </>
      ) : null}

      <Timeline application={application} />
    </>
  );
}

export function LocalBuddyHubScreen({ navigation }: Props) {
  const [application, setApplication] = useState<HostApplication | null>(null);
  const [hostProfile, setHostProfile] = useState<MyHostProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const next = await localBuddyApi.getApplication();
      setApplication(next);
      // Only an approved host has a profile; ignore failures so the application
      // view still renders if the profile read is unavailable.
      setHostProfile(
        next.status === 'APPROVED' ? await hostProfileApi.getMine().catch(() => null) : null,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onStart = async () => {
    setStarting(true);
    try {
      await localBuddyApi.startApplication();
      navigation.navigate('LocalBuddyApplication');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start. Please try again.');
    } finally {
      setStarting(false);
    }
  };

  if (loading && !application) {
    return <LoadingState label="Loading…" />;
  }

  if (error && !application) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon="cloud-offline-outline"
          title="Something went wrong"
          description={error}
          actionLabel="Try again"
          onActionPress={load}
        />
      </Screen>
    );
  }

  const notStarted = !application || application.status === 'NOT_STARTED';

  return (
    <Screen edges={[]} scroll>
      {notStarted ? (
        <IntroView onStart={onStart} starting={starting} />
      ) : (
        <DashboardView
          application={application}
          hostProfile={hostProfile}
          onContinue={() => navigation.navigate('LocalBuddyApplication')}
          onManageProfile={() => navigation.navigate('HostProfileEditor')}
          onViewRequests={() => navigation.navigate('HostBookingRequests')}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Intro
  introHeader: { alignItems: 'center', marginTop: spacing.lg, marginBottom: spacing.xl },
  introIcon: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  introTitle: { ...typography.h1, color: colors.text, textAlign: 'center' },
  introBody: {
    ...typography.body,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing.sm,
    maxWidth: 320,
  },
  card: { gap: spacing.sm, marginBottom: spacing.lg },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  benefitText: { ...typography.body, color: colors.text, flex: 1 },
  reviewTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  reviewTime: { ...typography.subhead, color: colors.muted, flex: 1 },
  cta: { marginTop: spacing.sm },
  // Dashboard
  heading: { ...typography.h1, color: colors.text, marginBottom: spacing.lg },
  statusTitle: { ...typography.h3, color: colors.text, marginTop: spacing.sm },
  statusBody: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  comment: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  commentLabel: { ...typography.label, color: colors.textSecondary },
  commentText: { ...typography.body, color: colors.text, marginTop: spacing.xs },
  cardCta: { marginTop: spacing.lg },
  // Timeline
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  timelineDot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.brand },
  timelineText: { flex: 1 },
  timelineLabel: { ...typography.subhead, color: colors.text },
  timelineMessage: { ...typography.caption, color: colors.muted, marginTop: 1 },
  timelineDate: { ...typography.caption, color: colors.muted },
});
