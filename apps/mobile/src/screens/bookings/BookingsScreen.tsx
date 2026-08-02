import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { bookingsApi } from '../../api/bookings';
import type { BookingSummary } from '../../api/types';
import { BookingCard, BookingCardSkeleton } from '../../components/BookingCard';
import { EmptyState } from '../../components/EmptyState';
import { Screen } from '../../components/Screen';
import { isTerminalBookingStatus } from '../../lib/booking';
import type { BookingsStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme/theme';

type Props = NativeStackScreenProps<BookingsStackParamList, 'BookingsList'>;

/** The traveller's own trips and requests. */
export function BookingsScreen({ navigation }: Props) {
  const [bookings, setBookings] = useState<BookingSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setBookings(await bookingsApi.listMine());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load your bookings.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (error && !bookings) {
    return (
      <Screen edges={['top']}>
        <Text style={styles.heading}>Bookings</Text>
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

  const upcoming = (bookings ?? []).filter((b) => !isTerminalBookingStatus(b.status));
  const past = (bookings ?? []).filter((b) => isTerminalBookingStatus(b.status));

  return (
    <Screen edges={['top']} scroll>
      <Text style={styles.heading}>Bookings</Text>

      {bookings === null ? (
        <View style={styles.list}>
          {[0, 1, 2].map((i) => (
            <BookingCardSkeleton key={i} />
          ))}
        </View>
      ) : bookings.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title="No bookings yet"
          description="Find a local host you like and send them a request."
          style={styles.state}
        />
      ) : (
        <>
          {upcoming.length > 0 ? (
            <View style={styles.list}>
              <Text style={styles.groupLabel}>Active</Text>
              {upcoming.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  perspective="TRAVELLER"
                  onPress={() => navigation.navigate('BookingDetails', { id: booking.id })}
                />
              ))}
            </View>
          ) : null}

          {past.length > 0 ? (
            <View style={styles.list}>
              <Text style={styles.groupLabel}>Past</Text>
              {past.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  perspective="TRAVELLER"
                  onPress={() => navigation.navigate('BookingDetails', { id: booking.id })}
                />
              ))}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.h1, color: colors.text, marginBottom: spacing.lg },
  list: { marginBottom: spacing.lg },
  groupLabel: {
    ...typography.label,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  state: { marginTop: spacing.xxl },
});
