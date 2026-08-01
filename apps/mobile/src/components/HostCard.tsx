import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';

import type { HostSummary } from '../api/types';
import { formatPrice } from '../lib/format';
import { colors, iconSize, spacing, typography } from '../theme/theme';
import { Avatar } from './Avatar';
import { Badge } from './Badge';
import { Card } from './Card';
import { Skeleton } from './Skeleton';

interface HostCardProps {
  host: HostSummary;
  onPress?: () => void;
}

function LocationRow({ city, country }: { city: string; country: string }) {
  return (
    <View style={styles.metaRow}>
      <Ionicons name="location-outline" size={iconSize.xs} color={colors.muted} />
      <Text style={styles.meta} numberOfLines={1}>
        {country ? `${city}, ${country}` : city}
      </Text>
    </View>
  );
}

function FromPrice({ host }: { host: HostSummary }) {
  if (!host.fromPrice) return null;
  return (
    <Text style={styles.price}>
      <Text style={styles.per}>from </Text>
      {formatPrice(host.fromPrice)}
    </Text>
  );
}

/** Portrait host card for the horizontal Home rails — the host is the hero. */
export function HostCard({ host, onPress }: HostCardProps) {
  const specialty = host.specialties[0];
  return (
    <Card padded={false} onPress={onPress} style={styles.card}>
      <Image source={{ uri: host.heroImageUrl }} style={styles.portrait} />
      <View style={styles.avatarWrap}>
        <Avatar uri={host.avatarUrl} name={host.displayName} size="lg" />
      </View>
      <View style={styles.body}>
        {specialty ? <Badge label={specialty.name} tone="brand" /> : null}
        <Text style={styles.name} numberOfLines={1}>
          {host.displayName}
        </Text>
        <Text style={styles.headline} numberOfLines={2}>
          {host.headline}
        </Text>
        <LocationRow city={host.primaryCity} country={host.country} />
        <FromPrice host={host} />
      </View>
    </Card>
  );
}

/** Compact host row for the Discover vertical list — the host still leads. */
export function HostRow({ host, onPress }: HostCardProps) {
  const specialty = host.specialties[0];
  return (
    <Card padded={false} onPress={onPress} style={styles.row}>
      <View style={styles.rowInner}>
        <Image source={{ uri: host.heroImageUrl }} style={styles.thumb} />
        <View style={styles.rowBody}>
          <Text style={styles.name} numberOfLines={1}>
            {host.displayName}
          </Text>
          <Text style={styles.headline} numberOfLines={2}>
            {host.headline}
          </Text>
          <LocationRow city={host.primaryCity} country={host.country} />
          <View style={styles.rowFooter}>
            {specialty ? <Badge label={specialty.name} tone="neutral" /> : <View />}
            <FromPrice host={host} />
          </View>
        </View>
      </View>
    </Card>
  );
}

/** Loading placeholder mirroring HostCard (Home rails). */
export function HostCardSkeleton() {
  return (
    <Card padded={false} style={styles.card}>
      <Skeleton width="100%" height={160} radius={0} />
      <View style={styles.skeletonBody}>
        <Skeleton width="60%" height={14} />
        <Skeleton width="90%" height={12} />
        <Skeleton width="45%" height={12} />
      </View>
    </Card>
  );
}

/** Loading placeholder mirroring HostRow (Discover list). */
export function HostRowSkeleton() {
  return (
    <Card padded={false} style={styles.skeletonRow}>
      <View style={styles.rowInner}>
        <Skeleton width={104} height={104} radius={0} />
        <View style={styles.skeletonRowBody}>
          <Skeleton width="55%" height={14} />
          <Skeleton width="85%" height={12} />
          <Skeleton width="40%" height={12} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { width: 260, overflow: 'hidden' },
  portrait: { width: '100%', height: 160, backgroundColor: colors.surfaceAlt },
  avatarWrap: { marginTop: -28, marginLeft: spacing.md },
  body: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    paddingTop: spacing.xs,
    gap: spacing.xs,
  },
  name: { ...typography.bodyStrong, color: colors.text },
  headline: { ...typography.caption, color: colors.textSecondary },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  meta: { ...typography.caption, color: colors.muted, flexShrink: 1 },
  price: { ...typography.bodyStrong, color: colors.text, marginTop: spacing.xs },
  per: { ...typography.caption, color: colors.muted, fontWeight: '400' },
  // Row variant
  row: { overflow: 'hidden' },
  rowInner: { flexDirection: 'row' },
  thumb: { width: 104, height: 104, backgroundColor: colors.surfaceAlt },
  rowBody: { flex: 1, padding: spacing.md, gap: 2 },
  rowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  // Skeletons
  skeletonBody: { padding: spacing.md, gap: spacing.sm },
  skeletonRow: { overflow: 'hidden', marginBottom: spacing.md },
  skeletonRowBody: { flex: 1, padding: spacing.md, gap: spacing.sm },
});
