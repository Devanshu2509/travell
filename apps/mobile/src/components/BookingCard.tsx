import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import type { BookingSummary } from '../api/types';
import { BOOKING_STATUS_META, formatBookingWhen, formatGuests } from '../lib/booking';
import { colors, iconSize, spacing, typography } from '../theme/theme';
import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Card } from './Card';
import { Skeleton } from './Skeleton';

interface BookingCardProps {
  booking: BookingSummary;
  /** Which side the viewer is on — decides whose name is shown. */
  perspective: 'TRAVELLER' | 'HOST';
  onPress?: () => void;
}

/** A booking row for the traveller's trips and the host's request queue. */
export function BookingCard({ booking, perspective, onPress }: BookingCardProps) {
  const meta = BOOKING_STATUS_META[booking.status];
  const party = perspective === 'TRAVELLER' ? booking.host : booking.traveller;

  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.header}>
        <Avatar uri={party.avatarUrl} name={party.name} size="sm" />
        <View style={styles.headerText}>
          <Text style={styles.name} numberOfLines={1}>
            {party.name ?? (perspective === 'TRAVELLER' ? 'Host' : 'Traveller')}
          </Text>
          <Text style={styles.reference}>{booking.reference}</Text>
        </View>
        <Badge label={meta.label} tone={meta.tone} />
      </View>

      <View style={styles.metaRow}>
        <Ionicons name="calendar-outline" size={iconSize.xs} color={colors.muted} />
        <Text style={styles.meta} numberOfLines={1}>
          {formatBookingWhen(booking.startsAt, booking.endsAt)}
        </Text>
      </View>
      <View style={styles.metaRow}>
        <Ionicons name="people-outline" size={iconSize.xs} color={colors.muted} />
        <Text style={styles.meta}>{formatGuests(booking.groupSize)}</Text>
      </View>
    </Card>
  );
}

/** Loading placeholder mirroring BookingCard. */
export function BookingCardSkeleton() {
  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Skeleton width={36} height={36} radius={18} />
        <View style={styles.headerText}>
          <Skeleton width="60%" height={14} />
          <Skeleton width="35%" height={11} />
        </View>
      </View>
      <Skeleton width="70%" height={12} />
      <Skeleton width="40%" height={12} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1, gap: 2 },
  name: { ...typography.bodyStrong, color: colors.text },
  reference: { ...typography.caption, color: colors.muted },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  meta: { ...typography.subhead, color: colors.textSecondary, flexShrink: 1 },
});
