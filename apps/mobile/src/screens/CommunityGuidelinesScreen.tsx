import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import { usersApi } from '../api/users';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { colors, fontSize, spacing } from '../theme/theme';

const GUIDELINES = [
  {
    title: 'Be respectful',
    body: 'Treat every traveler and host with kindness. Respect different cultures, backgrounds, and perspectives.',
  },
  {
    title: 'Keep it authentic',
    body: 'Share genuine experiences and honest information. Trust is what makes Travell work.',
  },
  {
    title: 'Prioritize safety',
    body: 'Meet in sensible places, communicate through the app, and report anything that feels unsafe.',
  },
  {
    title: 'No harassment or discrimination',
    body: 'Harassment, hate speech, and discrimination of any kind are never tolerated.',
  },
];

export function CommunityGuidelinesScreen() {
  const { setUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onAccept = async () => {
    setError(null);
    setLoading(true);
    try {
      const updated = await usersApi.acceptGuidelines();
      setUser(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not continue. Please try again.');
      setLoading(false);
    }
  };

  return (
    <Screen scroll>
      <Text style={styles.title}>Community Guidelines</Text>
      <Text style={styles.subtitle}>
        Travell works because of trust. Please agree to our community principles before you
        continue.
      </Text>

      <View style={styles.list}>
        {GUIDELINES.map((item) => (
          <View key={item.title} style={styles.item}>
            <Text style={styles.itemTitle}>{item.title}</Text>
            <Text style={styles.itemBody}>{item.body}</Text>
          </View>
        ))}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title="I Agree & Continue" onPress={onAccept} loading={loading} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.xl, fontWeight: '700', color: colors.text },
  subtitle: {
    fontSize: fontSize.md,
    color: colors.muted,
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  list: { marginBottom: spacing.lg },
  item: { marginBottom: spacing.xl },
  itemTitle: {
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  itemBody: { fontSize: fontSize.md, color: colors.muted, lineHeight: 22 },
  error: { color: colors.danger, fontSize: fontSize.sm, marginBottom: spacing.lg },
});
