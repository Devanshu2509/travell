import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { authApi } from '../api/auth';
import { ApiError } from '../api/client';
import { BackButton } from '../components/BackButton';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import { isValidPhone, normalizePhone } from '../lib/validation';
import type { RootStackParamList } from '../navigation/types';
import { colors, fontSize, spacing } from '../theme/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'PhoneAuth'>;

export function PhoneAuthScreen({ navigation }: Props) {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onContinue = async () => {
    const identifier = normalizePhone(phone);
    if (!isValidPhone(identifier)) {
      setError('Enter a valid phone number in international format, e.g. +14155550123.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await authApi.requestOtp('PHONE', identifier);
      navigation.navigate('OtpVerify', { channel: 'PHONE', identifier });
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
      <BackButton style={styles.back} />
      <Text style={styles.title}>Enter your phone number</Text>
      <Text style={styles.subtitle}>We will text you a 6-digit verification code.</Text>

      <View style={styles.form}>
        <TextField
          label="Phone number"
          value={phone}
          onChangeText={setPhone}
          error={error ?? undefined}
          placeholder="+1 415 555 0123"
          keyboardType="phone-pad"
          autoFocus
          autoComplete="tel"
        />
        <Button title="Send code" onPress={onContinue} loading={loading} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { marginBottom: spacing.lg },
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: fontSize.md, color: colors.muted, marginTop: spacing.sm },
  form: { marginTop: spacing.xxl },
});
