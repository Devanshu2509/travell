import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors, fontSize, spacing } from '../theme/theme';

/** Shown while authentication state is being restored on startup. */
export function SplashScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.logo}>Travell</Text>
      <ActivityIndicator color={colors.primary} style={styles.spinner} />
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
  logo: { fontSize: fontSize.title, fontWeight: '800', color: colors.primary },
  spinner: { marginTop: spacing.xl },
});
