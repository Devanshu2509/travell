import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing, typography } from '../theme/theme';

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

        <View style={styles.divider}>
          <View style={styles.line} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.line} />
        </View>

        <Button
          title="Continue with Email"
          variant="secondary"
          onPress={() => navigation.navigate('EmailAuth')}
        />

        <Text style={styles.legal}>
          By continuing, you agree to our Terms of Service and acknowledge our Privacy Policy.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between' },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  logo: { ...typography.display, fontSize: 40, lineHeight: 46, color: colors.brand },
  tagline: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  actions: { paddingBottom: spacing.md },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: spacing.xl },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  dividerText: { marginHorizontal: spacing.md, color: colors.muted, ...typography.caption },
  legal: {
    ...typography.caption,
    marginTop: spacing.xl,
    color: colors.muted,
    textAlign: 'center',
  },
});
