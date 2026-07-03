import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { accountApi } from '../api/account';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import type { ProfileStackParamList } from '../navigation/types';
import { colors, fontSize, spacing } from '../theme/theme';

type Props = NativeStackScreenProps<ProfileStackParamList, 'DeleteAccount'>;

const CONSEQUENCES = [
  'Any bookings you have may be cancelled.',
  'Your messages may be removed later.',
  'Deletion is not immediate — it takes effect after a short period.',
];

export function DeleteAccountScreen(_props: Props) {
  const { user, setUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requested = !!user?.deletionRequestedAt;

  const confirmDeletion = async () => {
    setError(null);
    setLoading(true);
    try {
      const updated = await accountApi.requestDeletion();
      setUser(updated);
      Alert.alert(
        'Deletion requested',
        'Your account is scheduled for deletion. You can keep using Travell until then.',
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not process your request.');
    } finally {
      setLoading(false);
    }
  };

  const onPressDelete = () => {
    Alert.alert(
      'Delete account?',
      'Any bookings may be cancelled and your messages may be removed later. Deletion is not immediate. Do you want to continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: confirmDeletion },
      ],
    );
  };

  return (
    <Screen edges={[]} scroll>
      <Text style={styles.title}>Delete account</Text>
      <Text style={styles.body}>Before you delete your account, please note:</Text>
      <View style={styles.list}>
        {CONSEQUENCES.map((item) => (
          <Text key={item} style={styles.bullet}>
            {'•'} {item}
          </Text>
        ))}
      </View>

      {requested ? (
        <Text style={styles.pending}>Your account is already scheduled for deletion.</Text>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        title={requested ? 'Deletion requested' : 'Delete my account'}
        variant="danger"
        onPress={onPressDelete}
        loading={loading}
        disabled={requested}
        style={styles.deleteButton}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text, marginBottom: spacing.md },
  body: { fontSize: fontSize.md, color: colors.text, marginBottom: spacing.md },
  list: { marginBottom: spacing.xl },
  bullet: { fontSize: fontSize.md, color: colors.muted, lineHeight: 24 },
  pending: { fontSize: fontSize.md, color: colors.text, marginBottom: spacing.md },
  error: { color: colors.danger, fontSize: fontSize.sm, marginBottom: spacing.md },
  deleteButton: { marginTop: spacing.md },
});
