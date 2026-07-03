import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text } from 'react-native';

import { colors, iconSize, radius, spacing, typography } from '../theme/theme';
import { AnimatedPressable } from './AnimatedPressable';

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Optional leading icon (used for category chips). */
  icon?: keyof typeof Ionicons.glyphMap;
}

/** A small selectable pill — language selection and Home category filters. */
export function Chip({ label, selected, onPress, icon }: ChipProps) {
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={iconSize.xs}
          color={selected ? colors.white : colors.textSecondary}
          style={styles.icon}
        />
      ) : null}
      <Text style={[styles.text, selected && styles.textSelected]}>{label}</Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.brand, borderColor: colors.brand },
  icon: { marginRight: spacing.xs },
  text: { ...typography.subhead, color: colors.textSecondary },
  textSelected: { color: colors.white, fontWeight: '600' },
});
