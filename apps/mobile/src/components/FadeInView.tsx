import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { durations } from '../theme/theme';

interface FadeInViewProps {
  children: ReactNode;
  /** Stagger delay (ms) so blocks cascade in gently. */
  delay?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Wraps content in a subtle fade + rise on mount. Used to stagger the Home
 * sections into view; reusable for any future screen that wants a calm entrance.
 */
export function FadeInView({ children, delay = 0, style }: FadeInViewProps) {
  return (
    <Animated.View entering={FadeInDown.duration(durations.slow).delay(delay)} style={style}>
      {children}
    </Animated.View>
  );
}
