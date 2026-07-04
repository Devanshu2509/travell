import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { BackButton } from '../components/BackButton';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import type { RootStackParamList } from '../navigation/types';
import { colors, fontSize, spacing } from '../theme/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'PasswordLogin'>;

export function PasswordLoginScreen({ route, navigation }: Props) {
  const { email } = route.params;
  const { signIn } = useAuth();

  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState(false);

  const onLogin = async () => {
    if (password.length === 0) {
      setError('Enter your password.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const result = await authApi.loginWithPassword(email, password);
      // signIn flips global auth state; the root navigator swaps this screen
      // out, so we intentionally don't reset loading on success.
      await signIn(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not log in. Please try again.');
      setLoading(false);
    }
  };

  // Fall back to the one-time code: send it, then hand off to the shared
  // OtpVerify screen for the same email.
  const onUseOtp = async () => {
    setError(null);
    setSwitching(true);
    try {
      await authApi.requestOtp('EMAIL', email);
      navigation.replace('OtpVerify', { channel: 'EMAIL', identifier: email });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not send the code. Please try again.',
      );
      setSwitching(false);
    }
  };

  return (
    <Screen scroll>
      <BackButton style={styles.back} />
      <Text style={styles.title}>Enter your password</Text>
      <Text style={styles.subtitle}>Log in to {email}.</Text>

      <View style={styles.form}>
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          error={error ?? undefined}
          placeholder="Your password"
          secureTextEntry
          autoCapitalize="none"
          autoFocus
          textContentType="password"
        />
        <Button title="Log in" onPress={onLogin} loading={loading} disabled={switching} />

        <Pressable
          onPress={onUseOtp}
          disabled={loading || switching}
          style={styles.altAction}
          accessibilityRole="button"
        >
          <Text style={styles.altText}>{switching ? 'Sending code…' : 'Use OTP instead'}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { marginBottom: spacing.lg },
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: fontSize.md, color: colors.muted, marginTop: spacing.sm },
  form: { marginTop: spacing.xxl },
  altAction: { alignItems: 'center', marginTop: spacing.xl },
  altText: { color: colors.primary, fontSize: fontSize.md, fontWeight: '600' },
});
