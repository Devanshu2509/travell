import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, shadows, spacing } from '../theme/theme';
import { AnimatedPressable } from './AnimatedPressable';

interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** Inner padding (default on). Turn off for image/edge-to-edge cards. */
  padded?: boolean;
  /** Soft shadow (default on). Turn off for flat, inline cards. */
  elevated?: boolean;
}

/**
 * The standard surface container: white, rounded, softly elevated. Tappable
 * cards animate on press. Used for sections, promos, list groups, and the
 * loading placeholders on Home.
 */
export function Card({ children, onPress, style, padded = true, elevated = true }: CardProps) {
  const cardStyle = [styles.card, padded && styles.padded, elevated && shadows.sm, style];

  if (onPress) {
    return (
      <AnimatedPressable onPress={onPress} style={cardStyle}>
        {children}
      </AnimatedPressable>
    );
  }
  return <View style={cardStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  padded: { padding: spacing.lg },
});
