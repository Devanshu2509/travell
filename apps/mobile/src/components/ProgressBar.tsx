import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius } from '../theme/theme';

interface ProgressBarProps {
  /** 0..1 */
  value: number;
  style?: StyleProp<ViewStyle>;
}

/** A slim progress track (multi-step flows, profile completion, etc.). */
export function ProgressBar({ value, style }: ProgressBarProps) {
  const pct = `${Math.max(0, Math.min(1, value)) * 100}%` as const;
  return (
    <View style={[styles.track, style]}>
      <View style={[styles.fill, { width: pct }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.brand },
});
