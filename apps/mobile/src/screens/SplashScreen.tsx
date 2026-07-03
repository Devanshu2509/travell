import { StyleSheet, Text, View } from 'react-native';

import { LoadingState } from '../components/LoadingState';
import { colors, spacing, typography } from '../theme/theme';

/** Shown while authentication state is being restored on startup. */
export function SplashScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.logo}>Travell</Text>
      <LoadingState style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  logo: { ...typography.display, color: colors.brand },
  loader: { flex: 0, marginTop: spacing.xl },
});
