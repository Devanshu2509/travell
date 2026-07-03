import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../auth/AuthContext';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Divider } from '../components/Divider';
import { ListItem } from '../components/ListItem';
import { Screen } from '../components/Screen';
import { Section } from '../components/Section';
import type { ProfileStackParamList } from '../navigation/types';
import { colors, spacing, typography } from '../theme/theme';

type Props = NativeStackScreenProps<ProfileStackParamList, 'ProfileHome'>;

const ONBOARDING_LABELS: Record<string, string> = {
  AUTHENTICATED: 'Getting started',
  PROFILE_COMPLETED: 'Profile completed',
  ONBOARDING_COMPLETED: 'Onboarding complete',
};

const ROW_INSET = 52; // icon circle (40) + gap (12) — aligns dividers under text

export function ProfileScreen({ navigation }: Props) {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const onLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      setLoggingOut(false);
    }
  };

  const name = user?.fullName?.trim() || 'Traveler';
  const status = user ? (ONBOARDING_LABELS[user.onboardingState] ?? user.onboardingState) : '';
  const complete = user?.onboardingState === 'ONBOARDING_COMPLETED';
  const languages = user?.languagesSpoken?.length ? user.languagesSpoken.join(', ') : 'Not added';

  return (
    <Screen edges={['top']} scroll>
      <View style={styles.header}>
        <Avatar
          uri={user?.profilePictureUrl}
          name={user?.fullName}
          fallback={user?.email}
          size="xl"
        />
        <Text style={styles.name}>{name}</Text>
        {status ? (
          <Badge label={status} tone={complete ? 'success' : 'brand'} style={styles.status} />
        ) : null}
      </View>

      {user?.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}

      <Section title="About you">
        <Card>
          <ListItem
            leadingIcon="mail-outline"
            title="Email"
            value={user?.email ?? 'Not added'}
            showChevron={false}
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="call-outline"
            title="Phone"
            value={user?.phone ?? 'Not added'}
            showChevron={false}
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="location-outline"
            title="City"
            value={user?.city ?? 'Not added'}
            showChevron={false}
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="flag-outline"
            title="Country"
            value={user?.country ?? 'Not added'}
            showChevron={false}
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="calendar-outline"
            title="Date of birth"
            value={user?.dateOfBirth ?? 'Not added'}
            showChevron={false}
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="language-outline"
            title="Languages"
            value={languages}
            showChevron={false}
          />
        </Card>
      </Section>

      <Section title="Account">
        <Card>
          <ListItem
            leadingIcon="create-outline"
            title="Edit profile"
            onPress={() => navigation.navigate('EditProfile')}
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="settings-outline"
            title="Settings"
            onPress={() => navigation.navigate('Settings')}
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="sparkles-outline"
            title="Become a Local Buddy"
            subtitle="Host travelers in your city"
            trailing={<Badge label="Soon" tone="neutral" />}
            showChevron={false}
          />
        </Card>
      </Section>

      <Button title="Log out" variant="secondary" onPress={onLogout} loading={loggingOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', marginBottom: spacing.lg },
  name: { ...typography.h2, color: colors.text, marginTop: spacing.md },
  status: { marginTop: spacing.sm },
  bio: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
});
