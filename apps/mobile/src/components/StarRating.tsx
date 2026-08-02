import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, iconSize, spacing, typography } from '../theme/theme';

interface StarRatingProps {
  value: number | null;
  /** Omit to render read-only (a displayed score rather than an input). */
  onChange?: (value: number) => void;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZES = { sm: iconSize.xs, md: iconSize.sm, lg: iconSize.lg } as const;

/**
 * One to five stars — the same component for entering a rating and for showing
 * one, so a displayed score always looks like what the traveller chose.
 */
export function StarRating({ value, onChange, label, size = 'md' }: StarRatingProps) {
  const dimension = SIZES[size];
  const readOnly = onChange === undefined;

  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = value !== null && star <= value;
          const icon = (
            <Ionicons
              name={filled ? 'star' : 'star-outline'}
              size={dimension}
              color={filled ? colors.star : colors.border}
            />
          );
          return readOnly ? (
            <View key={star}>{icon}</View>
          ) : (
            <Pressable
              key={star}
              onPress={() => onChange(star)}
              accessibilityRole="button"
              accessibilityLabel={`${star} star${star === 1 ? '' : 's'}`}
              hitSlop={6}
            >
              {icon}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { ...typography.label, color: colors.textSecondary },
  stars: { flexDirection: 'row', gap: spacing.xs },
});
