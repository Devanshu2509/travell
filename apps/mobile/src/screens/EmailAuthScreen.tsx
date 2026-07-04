import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { BackButton } from '../components/BackButton';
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

  // Returns the normalized email, or null after surfacing a validation error.
  const validEmail = (): string | null => {
    const identifier = email.trim().toLowerCase();
    if (!isValidEmail(identifier)) {
      setError('Enter a valid email address.');
      return null;
    }
    setError(null);
    return identifier;
  };

  const onContinueWithOtp = async () => {
    const identifier = validEmail();
    if (!identifier) {
      return;
    }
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

  const onContinueWithPassword = () => {
    const identifier = validEmail();
    if (!identifier) {
      return;
    }
    navigation.navigate('PasswordLogin', { email: identifier });
  };

  return (
    <Screen scroll>
      <BackButton style={styles.back} />
      <Text style={styles.title}>Continue with email</Text>
      <Text style={styles.subtitle}>
        Enter your email, then verify with a one-time code or your password.
      </Text>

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
        <Button title="Continue with OTP" onPress={onContinueWithOtp} loading={loading} />
        <Button
          title="Continue with password"
          variant="secondary"
          onPress={onContinueWithPassword}
          disabled={loading}
          style={styles.gap}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { marginBottom: spacing.lg },
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: fontSize.md, color: colors.muted, marginTop: spacing.sm },
  form: { marginTop: spacing.xxl },
  gap: { marginTop: spacing.md },
});
