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
import { useCountdown } from '../hooks/useCountdown';
import type { RootStackParamList } from '../navigation/types';
import { colors, fontSize, spacing } from '../theme/theme';

const RESEND_SECONDS = 60;

type Props = NativeStackScreenProps<RootStackParamList, 'OtpVerify'>;

export function OtpVerifyScreen({ route, navigation }: Props) {
  const { channel, identifier } = route.params;
  const { signIn } = useAuth();

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const { seconds, isActive, restart } = useCountdown(RESEND_SECONDS);

  const onVerify = async () => {
    if (code.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const result = await authApi.verifyOtp(channel, identifier, code);
      // signIn flips global auth state; the root navigator then swaps this
      // screen out, so we intentionally don't reset loading on success.
      await signIn(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed. Please try again.');
      setLoading(false);
    }
  };

  const onResend = async () => {
    if (isActive) {
      return;
    }
    setResending(true);
    setError(null);
    try {
      await authApi.requestOtp(channel, identifier);
      setCode('');
      restart();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resend the code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <Screen scroll>
      <BackButton style={styles.topBack} />
      <Text style={styles.title}>Enter the code</Text>
      <Text style={styles.subtitle}>We sent a 6-digit code to {identifier}.</Text>

      <View style={styles.form}>
        <TextField
          value={code}
          onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 6))}
          error={error ?? undefined}
          placeholder="••••••"
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
          textContentType="oneTimeCode"
          style={styles.codeInput}
        />
        <Button title="Verify" onPress={onVerify} loading={loading} disabled={code.length !== 6} />

        <View style={styles.resendRow}>
          {isActive ? (
            <Text style={styles.resendMuted}>Resend code in {seconds}s</Text>
          ) : (
            <Pressable onPress={onResend} disabled={resending} accessibilityRole="button">
              <Text style={styles.resendLink}>{resending ? 'Sending…' : 'Resend code'}</Text>
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.back}
          accessibilityRole="button"
        >
          <Text style={styles.backText}>
            Use a different {channel === 'PHONE' ? 'number' : 'email'}
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBack: { marginBottom: spacing.lg },
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: fontSize.md, color: colors.muted, marginTop: spacing.sm },
  form: { marginTop: spacing.xxl },
  codeInput: { textAlign: 'center', fontSize: fontSize.xl, letterSpacing: 8 },
  resendRow: { alignItems: 'center', marginTop: spacing.xl },
  resendMuted: { color: colors.muted, fontSize: fontSize.md },
  resendLink: { color: colors.primary, fontSize: fontSize.md, fontWeight: '600' },
  back: { alignItems: 'center', marginTop: spacing.xl },
  backText: { color: colors.muted, fontSize: fontSize.sm },
});
