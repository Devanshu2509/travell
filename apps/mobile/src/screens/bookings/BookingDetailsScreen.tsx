import { Ionicons } from '@expo/vector-icons';
import type { NavigationProp, RouteProp } from '@react-navigation/native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { bookingsApi } from '../../api/bookings';
import { conversationsApi } from '../../api/conversations';
import type { BookingDetail, RejectReasonCode } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { Avatar } from '../../components/Avatar';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { Screen } from '../../components/Screen';
import { Section } from '../../components/Section';
import {
  BOOKING_EVENT_LABELS,
  BOOKING_STATUS_META,
  DURATION_TYPE_LABELS,
  formatBookingDate,
  formatGuests,
  formatSlotRange,
} from '../../lib/booking';
import { colors, iconSize, radius, spacing, typography } from '../../theme/theme';

// Decoupled from a specific stack so the same screen serves both the traveller's
// Bookings tab and the host's request queue.
type Props = { route: RouteProp<{ BookingDetails: { id: string } }, 'BookingDetails'> };

/** Routes this screen can push. Registered by whichever stack hosts it. */
type BookingNavigation = NavigationProp<{
  Payment: { bookingId: string };
  Conversation: { id: string };
  SessionVerification: { bookingId: string; purpose: 'START' | 'END' };
  Review: { bookingId: string };
}>;

const MEETING_LABELS: Record<string, string> = {
  HOST_SUGGESTS: 'Host suggests a spot',
  TRAVELLER_SUGGESTS: 'Traveller suggests a spot',
  SPECIFIC_PLACE: 'A specific place',
};

const REJECT_REASON_LABELS: Record<RejectReasonCode, string> = {
  HOST_UNAVAILABLE: 'The host isn’t available then',
  OUTSIDE_SERVICE_AREA: 'Outside the area they host in',
  NOT_A_GOOD_MATCH: 'Not the right match for this trip',
  PERSONAL_EMERGENCY: 'A personal emergency came up',
  OTHER: 'Another reason',
};

/** The decline reasons a host can pick from. */
const REJECT_OPTIONS: { code: RejectReasonCode; label: string }[] = [
  { code: 'HOST_UNAVAILABLE', label: 'I’m not available' },
  { code: 'OUTSIDE_SERVICE_AREA', label: 'Outside my area' },
  { code: 'NOT_A_GOOD_MATCH', label: 'Not a good match' },
  { code: 'PERSONAL_EMERGENCY', label: 'Personal emergency' },
];

function Row({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={iconSize.sm} color={colors.muted} />
      <Text style={styles.rowText}>{label}</Text>
    </View>
  );
}

function Tags({ items }: { items: string[] }) {
  return (
    <View style={styles.tags}>
      {items.map((item) => (
        <Badge key={item} label={item} tone="neutral" />
      ))}
    </View>
  );
}

export function BookingDetailsScreen({ route }: Props) {
  const { id } = route.params;
  const { user } = useAuth();
  const navigation = useNavigation<BookingNavigation>();

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setBooking(await bookingsApi.getById(id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load this booking.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  // Refetch on focus so returning from the payment screen shows the new state.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // The host is the party the traveller is *not*. availableActions comes from
  // the server's state machine, so the UI never invents an affordance.
  const isTraveller = booking?.traveller.id === user?.id;
  const canDecide = Boolean(booking && !isTraveller && booking.availableActions.length > 0);

  const run = async (label: string, action: () => Promise<BookingDetail>) => {
    setActing(true);
    try {
      setBooking(await action());
    } catch (err) {
      Alert.alert(label, err instanceof ApiError ? err.message : 'Please try again.');
      void load();
    } finally {
      setActing(false);
    }
  };

  const onAccept = () =>
    Alert.alert('Accept this request?', 'The traveller will have 30 minutes to pay.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Accept', onPress: () => void run('Could not accept', () => bookingsApi.accept(id)) },
    ]);

  // The host picks a structured reason — it drives analytics and the traveller sees it.
  const onReject = () =>
    Alert.alert('Why are you declining?', 'The traveller will see this reason.', [
      ...REJECT_OPTIONS.map((option) => ({
        text: option.label,
        onPress: () => void run('Could not decline', () => bookingsApi.reject(id, option.code)),
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);

  const onPay = () => navigation.navigate('Payment', { bookingId: id });

  const onSession = (purpose: 'START' | 'END') =>
    navigation.navigate('SessionVerification', { bookingId: id, purpose });

  const onReview = () => navigation.navigate('Review', { bookingId: id });

  /** The conversation is opened by the backend on confirmation; we just find it. */
  const onOpenConversation = async () => {
    try {
      const conversations = await conversationsApi.list();
      const match = conversations.find((c) => c.bookingId === id);
      if (!match) {
        Alert.alert('Not ready yet', 'This conversation is still being set up. Try again shortly.');
        return;
      }
      navigation.navigate('Conversation', { id: match.id });
    } catch (err) {
      Alert.alert('Could not open', err instanceof ApiError ? err.message : 'Please try again.');
    }
  };

  if (loading && !booking) {
    return <LoadingState label="Loading booking…" />;
  }

  if (error || !booking) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn’t load"
          description={error ?? 'This booking is unavailable.'}
          actionLabel="Try again"
          onActionPress={load}
        />
      </Screen>
    );
  }

  const b = booking;
  const meta = BOOKING_STATUS_META[b.status];
  const party = isTraveller ? b.host : b.traveller;
  const details = b.requestDetails;

  return (
    <Screen edges={[]} scroll>
      <View style={styles.header}>
        <Text style={styles.reference}>{b.reference}</Text>
        <Badge label={meta.label} tone={meta.tone} />
      </View>

      <Card style={styles.partyCard}>
        <View style={styles.partyRow}>
          <Avatar uri={party.avatarUrl} name={party.name} size="md" />
          <View style={styles.partyText}>
            <Text style={styles.partyLabel}>{isTraveller ? 'Your host' : 'Traveller'}</Text>
            <Text style={styles.partyName}>{party.name ?? '—'}</Text>
          </View>
        </View>
      </Card>

      {b.status === 'REJECTED' && b.rejectReasonCode ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeLabel}>Reason</Text>
          <Text style={styles.noticeText}>{REJECT_REASON_LABELS[b.rejectReasonCode]}</Text>
          {b.rejectReasonNote ? <Text style={styles.noticeNote}>{b.rejectReasonNote}</Text> : null}
        </Card>
      ) : null}

      {b.hostAcceptanceNote ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeLabel}>A note from your host</Text>
          <Text style={styles.noticeText}>{b.hostAcceptanceNote}</Text>
        </Card>
      ) : null}

      {b.nextAction === 'PAYMENT_REQUIRED' ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeLabel}>What happens next</Text>
          <Text style={styles.noticeText}>
            {isTraveller
              ? 'Your host accepted. Pay to confirm — your times are held until the deadline.'
              : 'You accepted this request. The traveller has been asked to pay.'}
          </Text>
          {isTraveller ? <Button title="Pay now" onPress={onPay} style={styles.noticeCta} /> : null}
        </Card>
      ) : null}

      {b.nextAction === 'CHAT_AVAILABLE' ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeLabel}>Confirmed</Text>
          <Text style={styles.noticeText}>
            {isTraveller
              ? 'Payment received — your trip is confirmed. You can now message your host.'
              : 'The traveller has paid. This booking is confirmed and you can message them.'}
          </Text>
          <Button title="Open conversation" onPress={onOpenConversation} style={styles.noticeCta} />
        </Card>
      ) : null}

      {!isTraveller && (b.status === 'CONFIRMED' || b.status === 'CHECK_IN_PENDING') ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeLabel}>Ready to meet?</Text>
          <Text style={styles.noticeText}>
            Start the experience and we&apos;ll send your traveller a code to read out.
          </Text>
          <Button
            title="Start experience"
            onPress={() => onSession('START')}
            style={styles.noticeCta}
          />
        </Card>
      ) : null}

      {!isTraveller && (b.status === 'IN_PROGRESS' || b.status === 'CHECK_OUT_PENDING') ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeLabel}>Wrapping up?</Text>
          <Text style={styles.noticeText}>
            Finish the experience and we&apos;ll send your traveller a code to confirm.
          </Text>
          <Button
            title="Finish experience"
            onPress={() => onSession('END')}
            style={styles.noticeCta}
          />
        </Card>
      ) : null}

      {isTraveller && (b.status === 'CHECK_IN_PENDING' || b.status === 'CHECK_OUT_PENDING') ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeLabel}>Your host needs a code</Text>
          <Text style={styles.noticeText}>
            We&apos;ve sent you a 6-digit code. Read it out to your host so they can
            {b.status === 'CHECK_IN_PENDING' ? ' start' : ' complete'} the experience.
          </Text>
        </Card>
      ) : null}

      {b.status === 'COMPLETED' ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeLabel}>Completed</Text>
          <Text style={styles.noticeText}>
            {b.actualDurationMinutes !== null
              ? `You spent ${b.actualDurationMinutes} minutes together.`
              : 'This experience is complete.'}
          </Text>
          {isTraveller && b.canReview ? (
            <Button title="Leave a review" onPress={onReview} style={styles.noticeCta} />
          ) : null}
          {isTraveller && b.reviewSubmitted ? (
            <Button
              title="View your review"
              variant="secondary"
              onPress={onReview}
              style={styles.noticeCta}
            />
          ) : null}
        </Card>
      ) : null}

      {b.status === 'PAYMENT_EXPIRED' ? (
        <Card style={styles.notice}>
          <Text style={styles.noticeLabel}>Payment window closed</Text>
          <Text style={styles.noticeText}>
            This booking was released because payment wasn&apos;t completed in time.
          </Text>
        </Card>
      ) : null}

      <Section title="When">
        {b.slots.map((slot) => (
          <View key={slot.sequence} style={styles.slot}>
            <Text style={styles.slotDate}>{formatBookingDate(slot.startsAt)}</Text>
            <Text style={styles.slotTime}>{formatSlotRange(slot.startsAt, slot.endsAt)}</Text>
          </View>
        ))}
        <Row icon="hourglass-outline" label={DURATION_TYPE_LABELS[b.durationType]} />
      </Section>

      <Section title="Details">
        <Row icon="people-outline" label={formatGuests(b.groupSize)} />
        <Row icon="location-outline" label={MEETING_LABELS[b.meetingPreference] ?? '—'} />
        {b.meetingPointNote ? <Row icon="navigate-outline" label={b.meetingPointNote} /> : null}
        {b.languages.length > 0 ? (
          <Row icon="chatbubble-ellipses-outline" label={b.languages.join(', ')} />
        ) : null}
      </Section>

      {details.tripPurpose || details.interests?.length || details.specialRequests ? (
        <Section title="What they're after">
          {details.tripPurpose ? <Text style={styles.body}>{details.tripPurpose}</Text> : null}
          {details.interests?.length ? <Tags items={details.interests} /> : null}
          {details.specialRequests ? (
            <>
              <Text style={styles.fieldLabel}>Special requests</Text>
              <Text style={styles.body}>{details.specialRequests}</Text>
            </>
          ) : null}
        </Section>
      ) : null}

      {b.accessibilityNeeds.length > 0 ? (
        <Section title="Accessibility">
          <Tags items={b.accessibilityNeeds} />
        </Section>
      ) : null}

      <Section title="References" subtitle="Quote these if you contact support">
        <Row icon="bookmark-outline" label={`Booking ${b.references.booking}`} />
        {b.references.payment ? (
          <Row icon="card-outline" label={`Payment ${b.references.payment}`} />
        ) : null}
        {b.references.conversation ? (
          <Row icon="chatbubble-outline" label={`Conversation ${b.references.conversation}`} />
        ) : null}
        {b.references.session ? (
          <Row icon="shield-checkmark-outline" label={`Session ${b.references.session}`} />
        ) : null}
        {b.references.review ? (
          <Row icon="star-outline" label={`Review ${b.references.review}`} />
        ) : null}
      </Section>

      <Section title="Timeline">
        <Card>
          {b.timeline.map((entry, index) => (
            <View key={`${entry.type}-${index}`} style={styles.timelineRow}>
              <View style={styles.timelineDot} />
              <View style={styles.timelineText}>
                <Text style={styles.timelineLabel}>
                  {BOOKING_EVENT_LABELS[entry.type] ?? entry.type}
                </Text>
                {entry.message ? <Text style={styles.timelineMessage}>{entry.message}</Text> : null}
              </View>
              <Text style={styles.timelineDate}>
                {new Date(entry.timestamp).toLocaleDateString(undefined, {
                  day: 'numeric',
                  month: 'short',
                })}
              </Text>
            </View>
          ))}
        </Card>
      </Section>

      {canDecide ? (
        <View style={styles.actions}>
          <Button title="Accept request" onPress={onAccept} loading={acting} />
          <Button title="Decline" variant="secondary" onPress={onReject} disabled={acting} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reference: { ...typography.h2, color: colors.text },
  partyCard: { marginTop: spacing.lg },
  partyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  partyText: { flex: 1 },
  partyLabel: { ...typography.caption, color: colors.muted },
  partyName: { ...typography.bodyStrong, color: colors.text },
  notice: { marginTop: spacing.md, backgroundColor: colors.surfaceAlt },
  noticeLabel: { ...typography.label, color: colors.textSecondary },
  noticeText: { ...typography.body, color: colors.text, marginTop: spacing.xs },
  noticeNote: { ...typography.subhead, color: colors.textSecondary, marginTop: spacing.xs },
  noticeCta: { marginTop: spacing.md },
  slot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    marginBottom: spacing.xs,
  },
  slotDate: { ...typography.bodyStrong, color: colors.text },
  slotTime: { ...typography.subhead, color: colors.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  rowText: { ...typography.body, color: colors.textSecondary, flex: 1 },
  body: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.sm },
  fieldLabel: { ...typography.label, color: colors.textSecondary, marginTop: spacing.sm },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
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
  actions: { gap: spacing.md, marginTop: spacing.xl, marginBottom: spacing.xl },
});
