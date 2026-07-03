import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, spacing } from '../theme/theme';

interface DividerProps {
  /** Indent the line from the left (e.g. to align under a list item's text). */
  inset?: number;
  style?: StyleProp<ViewStyle>;
}

/** A hairline separator for list rows and grouped content. */
export function Divider({ inset = 0, style }: DividerProps) {
  return <View style={[styles.line, inset ? { marginLeft: inset } : null, style]} />;
}

const styles = StyleSheet.create({
  line: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
});
