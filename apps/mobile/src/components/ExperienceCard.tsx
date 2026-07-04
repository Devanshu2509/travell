import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';

import type { Experience } from '../api/types';
import { formatDuration, formatPrice } from '../lib/format';
import { colors, iconSize, spacing, typography } from '../theme/theme';
import { Badge } from './Badge';
import { Card } from './Card';

interface ExperienceCardProps {
  experience: Experience;
  onPress?: () => void;
}

function MetaRow({ city, durationMinutes }: { city: string; durationMinutes: number }) {
  return (
    <View style={styles.metaRow}>
      <Ionicons name="location-outline" size={iconSize.xs} color={colors.muted} />
      <Text style={styles.meta} numberOfLines={1}>
        {city} · {formatDuration(durationMinutes)}
      </Text>
    </View>
  );
}

function PriceLine({ experience }: ExperienceCardProps) {
  return (
    <Text style={styles.price}>
      {formatPrice(experience.price)} <Text style={styles.per}>/ person</Text>
    </Text>
  );
}

/** Wide experience card for the horizontal Featured / Nearby carousels. */
export function ExperienceCard({ experience, onPress }: ExperienceCardProps) {
  return (
    <Card padded={false} onPress={onPress} style={styles.card}>
      <Image source={{ uri: experience.coverImageUrl }} style={styles.cover} />
      <View style={styles.body}>
        <Badge label={experience.category.name} tone="brand" />
        <Text style={styles.title} numberOfLines={2}>
          {experience.title}
        </Text>
        <MetaRow city={experience.city} durationMinutes={experience.durationMinutes} />
        <PriceLine experience={experience} />
      </View>
    </Card>
  );
}

/** Compact horizontal row for the Recommended feed. */
export function ExperienceRow({ experience, onPress }: ExperienceCardProps) {
  return (
    <Card padded={false} onPress={onPress} style={styles.row}>
      <View style={styles.rowInner}>
        <Image source={{ uri: experience.coverImageUrl }} style={styles.thumb} />
        <View style={styles.rowBody}>
          <Text style={styles.rowCategory}>{experience.category.name}</Text>
          <Text style={styles.title} numberOfLines={2}>
            {experience.title}
          </Text>
          <MetaRow city={experience.city} durationMinutes={experience.durationMinutes} />
          <PriceLine experience={experience} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { width: 260, overflow: 'hidden' },
  cover: { width: '100%', height: 150, backgroundColor: colors.surfaceAlt },
  body: { padding: spacing.md, gap: spacing.xs },
  title: { ...typography.bodyStrong, color: colors.text },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  meta: { ...typography.caption, color: colors.muted, flexShrink: 1 },
  price: { ...typography.bodyStrong, color: colors.text, marginTop: spacing.xs },
  per: { ...typography.caption, color: colors.muted, fontWeight: '400' },
  // Row variant
  row: { overflow: 'hidden' },
  rowInner: { flexDirection: 'row' },
  thumb: { width: 104, height: 104, backgroundColor: colors.surfaceAlt },
  rowBody: { flex: 1, padding: spacing.md, gap: 2 },
  rowCategory: { ...typography.caption, color: colors.brand, fontWeight: '600' },
});
