import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import { colors, fontSize, spacing } from '../theme/theme';

export function HomeScreen() {
  const { user, logout } = useAuth();
  const [loading, setLoading] = useState(false);

  const onLogout = async () => {
    setLoading(true);
    try {
      await logout();
    } catch {
      setLoading(false);
    }
  };

  const name = user?.fullName?.trim() || 'traveler';

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.center}>
        <Text style={styles.welcome}>Welcome {name}</Text>
        <Text style={styles.subtitle}>Onboarding complete 🎉</Text>
      </View>
      <Button title="Log out" variant="secondary" onPress={onLogout} loading={loading} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'space-between' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  welcome: { fontSize: fontSize.title, fontWeight: '800', color: colors.text, textAlign: 'center' },
  subtitle: { fontSize: fontSize.md, color: colors.muted, marginTop: spacing.md },
});
