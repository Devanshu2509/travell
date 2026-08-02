import type { NavigationProp } from '@react-navigation/native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { bookingsApi } from '../../api/bookings';
import type { BookingSummary } from '../../api/types';
import { BookingCard, BookingCardSkeleton } from '../../components/BookingCard';
import { EmptyState } from '../../components/EmptyState';
import { Screen } from '../../components/Screen';
import { colors, spacing, typography } from '../../theme/theme';

// Registered in both the profile stack and the host stack, so the screen types
// only the routes it actually pushes rather than one parent param list.
type HostBookingsNavigation = NavigationProp<{ BookingDetails: { id: string } }>;

/** The host's queue: requests awaiting a decision, then everything already decided. */
export function HostBookingRequestsScreen() {
  const navigation = useNavigation<HostBookingsNavigation>();
  const [bookings, setBookings] = useState<BookingSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setBookings(await bookingsApi.listForHost());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load your requests.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (error && !bookings) {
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

  const pending = (bookings ?? []).filter((b) => b.status === 'PENDING');
  const decided = (bookings ?? []).filter((b) => b.status !== 'PENDING');

  return (
    <Screen edges={[]} scroll>
      {bookings === null ? (
        <View style={styles.list}>
          {[0, 1, 2].map((i) => (
            <BookingCardSkeleton key={i} />
          ))}
        </View>
      ) : bookings.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title="No requests yet"
          description="When travellers request you, they'll appear here for you to accept or decline."
          style={styles.state}
        />
      ) : (
        <>
          {pending.length > 0 ? (
            <View style={styles.list}>
              <Text style={styles.groupLabel}>Needs your response</Text>
              {pending.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  perspective="HOST"
                  onPress={() => navigation.navigate('BookingDetails', { id: booking.id })}
                />
              ))}
            </View>
          ) : null}

          {decided.length > 0 ? (
            <View style={styles.list}>
              <Text style={styles.groupLabel}>Decided</Text>
              {decided.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  perspective="HOST"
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
  list: { marginBottom: spacing.lg },
  groupLabel: { ...typography.label, color: colors.textSecondary, marginBottom: spacing.sm },
  state: { marginTop: spacing.xxl },
});
