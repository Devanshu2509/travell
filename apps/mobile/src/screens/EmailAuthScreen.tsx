import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import { isValidEmail } from '../lib/validation';
import type { RootStackParamList } from '../navigation/types';
import { colors, fontSize, spacing } from '../theme/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'EmailAuth'>;

export function EmailAuthScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onContinue = async () => {
    const identifier = email.trim().toLowerCase();
    if (!isValidEmail(identifier)) {
      setError('Enter a valid email address.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await authApi.requestOtp('EMAIL', identifier);
      navigation.navigate('OtpVerify', { channel: 'EMAIL', identifier });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not send the code. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll>
      <Text style={styles.title}>Enter your email</Text>
      <Text style={styles.subtitle}>We will email you a 6-digit verification code.</Text>

      <View style={styles.form}>
        <TextField
          label="Email address"
          value={email}
          onChangeText={setEmail}
          error={error ?? undefined}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          autoComplete="email"
        />
        <Button title="Send code" onPress={onContinue} loading={loading} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: fontSize.md, color: colors.muted, marginTop: spacing.sm },
  form: { marginTop: spacing.xxl },
});
