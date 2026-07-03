import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, spacing, typography } from '../theme/theme';

interface LoadingStateProps {
  label?: string;
  style?: StyleProp<ViewStyle>;
}

/** Centered spinner with an optional label — the canonical full-area loader. */
export function LoadingState({ label, style }: LoadingStateProps) {
  return (
    <View style={[styles.container, style]}>
      <ActivityIndicator color={colors.brand} />
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  label: { ...typography.subhead, color: colors.muted, marginTop: spacing.md },
});
