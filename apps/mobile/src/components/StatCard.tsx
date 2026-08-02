import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { colors, iconSize, radius, spacing, typography } from '../theme/theme';
import { Card } from './Card';
import { Skeleton } from './Skeleton';

interface StatCardProps {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Draws attention when the number needs the host to do something. */
  emphasis?: boolean;
  caption?: string;
  onPress?: () => void;
}

/** One number on the dashboard. Deliberately plain — no charts, no trends. */
export function StatCard({ label, value, icon, emphasis, caption, onPress }: StatCardProps) {
  return (
    <Card onPress={onPress} style={[styles.card, emphasis && styles.cardEmphasis]}>
      <View style={[styles.iconWrap, emphasis && styles.iconWrapEmphasis]}>
        <Ionicons name={icon} size={iconSize.sm} color={emphasis ? colors.white : colors.brand} />
      </View>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </Card>
  );
}

export function StatCardSkeleton() {
  return (
    <Card style={styles.card}>
      <Skeleton width={36} height={36} radius={radius.md} />
      <Skeleton width="50%" height={22} />
      <Skeleton width="80%" height={12} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, minWidth: 150, gap: spacing.xs },
  cardEmphasis: { borderColor: colors.brand },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  iconWrapEmphasis: { backgroundColor: colors.brand },
  value: { ...typography.h2, color: colors.text },
  label: { ...typography.caption, color: colors.textSecondary },
  caption: { ...typography.caption, color: colors.muted },
});
