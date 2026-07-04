import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, iconSize, layout, radius, shadows } from '../theme/theme';
import { AnimatedPressable } from './AnimatedPressable';

interface BackButtonProps {
  /** Defaults to `navigation.goBack()`. */
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * A circular back affordance used on internal / pushed screens (Experience
 * Details, auth steps). Defaults to popping the current screen. Position it
 * in-flow (top of content) or absolutely (over a hero) via `style`.
 */
export function BackButton({ onPress, style }: BackButtonProps) {
  const navigation = useNavigation();

  return (
    <AnimatedPressable
      onPress={onPress ?? (() => navigation.goBack())}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      hitSlop={layout.hitSlop}
      style={[styles.button, style]}
    >
      <Ionicons name="chevron-back" size={iconSize.md} color={colors.text} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
});
