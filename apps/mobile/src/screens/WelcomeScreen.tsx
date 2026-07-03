import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import type { RootStackParamList } from '../navigation/types';
import { colors, fontSize, spacing } from '../theme/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.hero}>
        <Text style={styles.logo}>Travell</Text>
        <Text style={styles.tagline}>Travel through the eyes of locals.</Text>
      </View>

      <View style={styles.actions}>
        <Button title="Continue with Phone" onPress={() => navigation.navigate('PhoneAuth')} />
        <Button
          title="Continue with Email"
          variant="secondary"
          onPress={() => navigation.navigate('EmailAuth')}
          style={styles.gap}
        />

        <View style={styles.divider}>
          <View style={styles.line} />
          <Text style={styles.dividerText}>more options</Text>
          <View style={styles.line} />
        </View>

        <Button title="Continue with Google" variant="secondary" subtitle="Coming soon" disabled />
        <Button
          title="Continue with Apple"
          variant="secondary"
          subtitle="Coming soon"
          disabled
          style={styles.gap}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between' },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  logo: { fontSize: fontSize.title, fontWeight: '800', color: colors.primary },
  tagline: {
    fontSize: fontSize.md,
    color: colors.muted,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  actions: { paddingBottom: spacing.md },
  gap: { marginTop: spacing.md },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: spacing.xl },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { marginHorizontal: spacing.md, color: colors.muted, fontSize: fontSize.sm },
});
