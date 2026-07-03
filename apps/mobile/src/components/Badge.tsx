import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing, typography } from '../theme/theme';

type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';

interface BadgeProps {
  label?: string;
  /** Render a small solid dot instead of a label (e.g. notification indicator). */
  dot?: boolean;
  tone?: Tone;
  style?: StyleProp<ViewStyle>;
}

const TONES: Record<Tone, { bg: string; fg: string; solid: string }> = {
  brand: { bg: colors.brandSoft, fg: colors.brandDark, solid: colors.brand },
  success: { bg: colors.successSoft, fg: colors.success, solid: colors.success },
  warning: { bg: colors.warningSoft, fg: colors.warning, solid: colors.warning },
  danger: { bg: colors.dangerSoft, fg: colors.danger, solid: colors.danger },
  neutral: { bg: colors.surfaceAlt, fg: colors.textSecondary, solid: colors.muted },
};

/** A compact status label, or a solid dot indicator. */
export function Badge({ label, dot = false, tone = 'brand', style }: BadgeProps) {
  const palette = TONES[tone];

  if (dot) {
    return <View style={[styles.dot, { backgroundColor: palette.solid }, style]} />;
  }

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      <Text style={[styles.label, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  label: { ...typography.caption, fontWeight: '600' },
  dot: { width: 9, height: 9, borderRadius: radius.pill },
});
