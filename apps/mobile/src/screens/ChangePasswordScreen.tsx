import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { accountApi } from '../api/account';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import type { ProfileStackParamList } from '../navigation/types';
import { colors, fontSize, spacing } from '../theme/theme';

const MIN_LENGTH = 8;

type Props = NativeStackScreenProps<ProfileStackParamList, 'ChangePassword'>;

export function ChangePasswordScreen({ navigation }: Props) {
  const { user, setUser } = useAuth();
  const hasPassword = !!user?.hasPassword;

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (hasPassword && currentPassword.length === 0) {
      setError('Enter your current password.');
      return;
    }
    if (newPassword.length < MIN_LENGTH) {
      setError(`Password must be at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const updated = await accountApi.setPassword(
        newPassword,
        hasPassword ? currentPassword : undefined,
      );
      setUser(updated);
      Alert.alert(
        hasPassword ? 'Password changed' : 'Password set',
        'Your password has been saved.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your password.');
      setLoading(false);
    }
  };

  return (
    <Screen edges={[]} scroll>
      <Text style={styles.title}>{hasPassword ? 'Change password' : 'Set password'}</Text>
      <Text style={styles.subtitle}>
        {hasPassword
          ? 'Enter your current password and choose a new one.'
          : 'Add a password so you can sign in without a one-time code.'}
      </Text>

      <View style={styles.form}>
        {hasPassword ? (
          <TextField
            label="Current password"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Current password"
            secureTextEntry
            autoCapitalize="none"
          />
        ) : null}
        <TextField
          label="New password"
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="At least 8 characters"
          secureTextEntry
          autoCapitalize="none"
        />
        <TextField
          label="Confirm new password"
          value={confirm}
          onChangeText={setConfirm}
          placeholder="Re-enter password"
          secureTextEntry
          autoCapitalize="none"
          error={error ?? undefined}
        />
        <Button title="Save password" onPress={onSubmit} loading={loading} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: fontSize.md, color: colors.muted, marginTop: spacing.sm },
  form: { marginTop: spacing.xxl },
});
