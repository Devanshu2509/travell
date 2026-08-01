import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';

import type { Experience } from '../api/types';
import { formatDuration, formatPrice } from '../lib/format';
import { colors, iconSize, spacing, typography } from '../theme/theme';
import { Card } from './Card';

interface ExperienceRowProps {
  experience: Experience;
  onPress?: () => void;
}

/**
 * Compact row for a host's example experience (a portfolio item shown inside the
 * Host Profile). Experiences are examples of what a host can do, not bookable
 * products — so this is a display card, not a marketplace entry point.
 */
export function ExperienceRow({ experience, onPress }: ExperienceRowProps) {
  return (
    <Card padded={false} onPress={onPress} style={styles.row}>
      <View style={styles.rowInner}>
        <Image source={{ uri: experience.coverImageUrl }} style={styles.thumb} />
        <View style={styles.rowBody}>
          <Text style={styles.rowCategory}>{experience.category.name}</Text>
          <Text style={styles.title} numberOfLines={2}>
            {experience.title}
          </Text>
          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={iconSize.xs} color={colors.muted} />
            <Text style={styles.meta} numberOfLines={1}>
              {experience.city} · {formatDuration(experience.durationMinutes)}
            </Text>
          </View>
          <Text style={styles.price}>
            {formatPrice(experience.price)} <Text style={styles.per}>/ person</Text>
          </Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { overflow: 'hidden' },
  rowInner: { flexDirection: 'row' },
  thumb: { width: 104, height: 104, backgroundColor: colors.surfaceAlt },
  rowBody: { flex: 1, padding: spacing.md, gap: 2 },
  rowCategory: { ...typography.caption, color: colors.brand, fontWeight: '600' },
  title: { ...typography.bodyStrong, color: colors.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  meta: { ...typography.caption, color: colors.muted, flexShrink: 1 },
  price: { ...typography.bodyStrong, color: colors.text, marginTop: spacing.xs },
  per: { ...typography.caption, color: colors.muted, fontWeight: '400' },
});
