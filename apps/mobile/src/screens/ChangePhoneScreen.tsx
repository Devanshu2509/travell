import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { accountApi } from '../api/account';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import { useCountdown } from '../hooks/useCountdown';
import { isValidPhone, normalizePhone } from '../lib/validation';
import type { ProfileStackParamList } from '../navigation/types';
import { colors, fontSize, spacing } from '../theme/theme';

const RESEND_SECONDS = 60;

type Props = NativeStackScreenProps<ProfileStackParamList, 'ChangePhone'>;

export function ChangePhoneScreen({ navigation }: Props) {
  const { user, setUser } = useAuth();
  const hasPhone = !!user?.phone;

  const [step, setStep] = useState<'enter' | 'verify'>('enter');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const { seconds, isActive, restart } = useCountdown(RESEND_SECONDS);

  const normalizedPhone = normalizePhone(phone);

  const onSendCode = async () => {
    if (!isValidPhone(normalizedPhone)) {
      setError('Enter a valid phone number in international format, e.g. +14155550123.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await accountApi.requestPhoneChange(normalizedPhone);
      setStep('verify');
      restart();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not send the code. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const onVerify = async () => {
    if (code.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const updated = await accountApi.verifyPhoneChange(normalizedPhone, code);
      setUser(updated);
      Alert.alert('Phone updated', 'Your phone number has been changed.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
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
      await accountApi.requestPhoneChange(normalizedPhone);
      setCode('');
      restart();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resend the code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <Screen edges={[]} scroll>
      {step === 'enter' ? (
        <>
          <Text style={styles.title}>{hasPhone ? 'Change phone number' : 'Add phone number'}</Text>
          <Text style={styles.subtitle}>
            {hasPhone
              ? `Your current number is ${user?.phone}. `
              : 'Add a phone number to your account. '}
            We will text a 6-digit code to confirm it.
          </Text>
          <View style={styles.form}>
            <TextField
              label="New phone number"
              value={phone}
              onChangeText={setPhone}
              error={error ?? undefined}
              placeholder="+1 415 555 0123"
              keyboardType="phone-pad"
              autoFocus
            />
            <Button title="Send code" onPress={onSendCode} loading={loading} />
          </View>
        </>
      ) : (
        <>
          <Text style={styles.title}>Enter the code</Text>
          <Text style={styles.subtitle}>We sent a 6-digit code to {normalizedPhone}.</Text>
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
            <Button
              title="Verify & save"
              onPress={onVerify}
              loading={loading}
              disabled={code.length !== 6}
            />
            <View style={styles.resendRow}>
              {isActive ? (
                <Text style={styles.resendMuted}>Resend code in {seconds}s</Text>
              ) : (
                <Pressable onPress={onResend} disabled={resending} accessibilityRole="button">
                  <Text style={styles.resendLink}>{resending ? 'Sending…' : 'Resend code'}</Text>
                </Pressable>
              )}
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: fontSize.md, color: colors.muted, marginTop: spacing.sm },
  form: { marginTop: spacing.xxl },
  codeInput: { textAlign: 'center', fontSize: fontSize.xl, letterSpacing: 8 },
  resendRow: { alignItems: 'center', marginTop: spacing.xl },
  resendMuted: { color: colors.muted, fontSize: fontSize.md },
  resendLink: { color: colors.primary, fontSize: fontSize.md, fontWeight: '600' },
});
