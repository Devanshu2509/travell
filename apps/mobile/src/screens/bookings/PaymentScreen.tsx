import { Ionicons } from '@expo/vector-icons';
import type { RouteProp } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { bookingsApi } from '../../api/bookings';
import { paymentsApi } from '../../api/payments';
import type { BookingDetail, Payment } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { Screen } from '../../components/Screen';
import { Section } from '../../components/Section';
import { formatBookingWhen, formatGuests } from '../../lib/booking';
import { formatPrice } from '../../lib/format';
import { colors, iconSize, radius, spacing, typography } from '../../theme/theme';

type Props = { route: RouteProp<{ Payment: { bookingId: string } }, 'Payment'> };

/** "04:37" — the remaining window, counted down locally from the server's value. */
function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function PaymentScreen({ route }: Props) {
  const { bookingId } = route.params;
  const navigation = useNavigation();

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const expiredRef = useRef(false);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      // Opening this screen opens the payment window. `create` is idempotent
      // while an attempt is live, so re-entering never double-charges.
      const [detail, created] = await Promise.all([
        bookingsApi.getById(bookingId),
        paymentsApi.create(bookingId),
      ]);
      setBooking(detail);
      setPayment(created);
      setRemaining(created.secondsRemaining);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t start this payment.');
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Tick down from the server's value; the server remains the authority on expiry.
  useEffect(() => {
    if (!payment || payment.status !== 'PENDING') return undefined;
    const timer = setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [payment]);

  // When the countdown hits zero, ask the server for the authoritative outcome.
  useEffect(() => {
    if (remaining > 0 || !payment || payment.status !== 'PENDING' || expiredRef.current) return;
    expiredRef.current = true;
    void paymentsApi
      .getForBooking(bookingId)
      .then((latest) => latest && setPayment(latest))
      .catch(() => undefined);
  }, [remaining, payment, bookingId]);

  const settle = async (outcome: 'complete' | 'fail') => {
    setPaying(true);
    try {
      const settled =
        outcome === 'complete'
          ? await paymentsApi.complete(bookingId)
          : await paymentsApi.fail(bookingId, 'Simulated decline');
      setPayment(settled);
      if (settled.status === 'SUCCEEDED') {
        Alert.alert('Payment successful', 'Your booking is confirmed.', [
          { text: 'Done', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (err) {
      Alert.alert('Payment failed', err instanceof ApiError ? err.message : 'Please try again.');
      void load();
    } finally {
      setPaying(false);
    }
  };

  if (loading && !payment) {
    return <LoadingState label="Preparing payment…" />;
  }

  if (error || !payment || !booking) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon="card-outline"
          title="Payment unavailable"
          description={error ?? 'This booking cannot be paid for right now.'}
          actionLabel="Try again"
          onActionPress={load}
        />
      </Screen>
    );
  }

  const money = { amount: payment.amount, currency: payment.currency };
  const isPending = payment.status === 'PENDING';
  const isSucceeded = payment.status === 'SUCCEEDED';
  const isExpired = payment.status === 'EXPIRED';
  const isFailed = payment.status === 'FAILED';

  return (
    <Screen edges={[]} scroll>
      <Text style={styles.heading}>{isSucceeded ? 'Payment complete' : 'Confirm and pay'}</Text>

      <Card style={styles.hostCard}>
        <View style={styles.hostRow}>
          <Avatar uri={booking.host.avatarUrl} name={booking.host.name} size="md" />
          <View style={styles.hostText}>
            <Text style={styles.hostLabel}>Your host</Text>
            <Text style={styles.hostName}>{booking.host.name ?? 'Host'}</Text>
          </View>
        </View>
      </Card>

      <Section title="Booking">
        <View style={styles.summaryRow}>
          <Ionicons name="calendar-outline" size={iconSize.xs} color={colors.muted} />
          <Text style={styles.summaryText}>
            {formatBookingWhen(booking.startsAt, booking.endsAt)}
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <Ionicons name="people-outline" size={iconSize.xs} color={colors.muted} />
          <Text style={styles.summaryText}>{formatGuests(booking.groupSize)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Ionicons name="pricetag-outline" size={iconSize.xs} color={colors.muted} />
          <Text style={styles.summaryText}>{booking.reference}</Text>
        </View>
      </Section>

      <Section title="Amount">
        <Card style={styles.amountCard}>
          <Text style={styles.amount}>{formatPrice(money)}</Text>
          <Text style={styles.amountNote}>{payment.currency} · paid to Travell</Text>
        </Card>
      </Section>

      {isPending ? (
        <Card style={styles.countdownCard}>
          <Text style={styles.countdownLabel}>Time remaining to pay</Text>
          <Text style={styles.countdown}>{formatCountdown(remaining)}</Text>
          <Text style={styles.countdownNote}>
            Your host is holding these times. If payment isn&apos;t completed, the booking is
            released.
          </Text>
        </Card>
      ) : (
        <Card style={styles.statusCard}>
          <Badge
            label={payment.status}
            tone={isSucceeded ? 'success' : isFailed || isExpired ? 'danger' : 'brand'}
          />
          <Text style={styles.statusText}>
            {isSucceeded
              ? 'Your booking is confirmed. Your host has been notified.'
              : isExpired
                ? 'The payment window closed and this booking was released.'
                : (payment.failureReason ?? 'This payment did not go through.')}
          </Text>
        </Card>
      )}

      {isPending ? (
        <View style={styles.actions}>
          <Button
            title={`Pay ${formatPrice(money)}`}
            onPress={() => settle('complete')}
            loading={paying}
          />
          <Button
            title="Simulate failed payment"
            variant="secondary"
            onPress={() => settle('fail')}
            disabled={paying}
          />
          <Text style={styles.footnote}>
            No real gateway is connected yet — these buttons stand in for a provider&apos;s
            response.
          </Text>
        </View>
      ) : isFailed ? (
        <View style={styles.actions}>
          <Button title="Try again" onPress={load} />
        </View>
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
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  summaryText: { ...typography.body, color: colors.textSecondary, flex: 1 },
  amountCard: { alignItems: 'center', paddingVertical: spacing.lg },
  amount: { ...typography.h1, color: colors.text },
  amountNote: { ...typography.caption, color: colors.muted, marginTop: spacing.xs },
  countdownCard: {
    alignItems: 'center',
    marginTop: spacing.md,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
  },
  countdownLabel: { ...typography.label, color: colors.textSecondary },
  countdown: { ...typography.h1, color: colors.brand, marginTop: spacing.xs },
  countdownNote: {
    ...typography.caption,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  statusCard: { marginTop: spacing.md, gap: spacing.sm, backgroundColor: colors.surfaceAlt },
  statusText: { ...typography.body, color: colors.text },
  actions: { gap: spacing.md, marginTop: spacing.xl, marginBottom: spacing.xl },
  footnote: { ...typography.caption, color: colors.muted, textAlign: 'center' },
});
