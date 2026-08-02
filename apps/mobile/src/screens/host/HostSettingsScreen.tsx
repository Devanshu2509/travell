import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { hostProfileApi } from '../../api/hostProfile';
import { hostProfileLifecycleApi } from '../../api/hostDashboard';
import type { MyHostProfile } from '../../api/types';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { ListItem } from '../../components/ListItem';
import { Screen } from '../../components/Screen';
import { Section } from '../../components/Section';
import { colors, spacing, typography } from '../../theme/theme';

type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';

const VISIBILITY: Record<string, { label: string; tone: Tone; detail: string }> = {
  DRAFT: {
    label: 'Hidden',
    tone: 'neutral',
    detail: 'Your profile is a draft and cannot be found by travellers.',
  },
  PUBLISHED: {
    label: 'Public',
    tone: 'success',
    detail: 'Travellers can find you in Discover and send booking requests.',
  },
  PAUSED: {
    label: 'Paused',
    tone: 'warning',
    detail: 'You are temporarily hidden. Resume whenever you are ready.',
  },
};

/** Availability, visibility, and the things a host can only ask support to do. */
export function HostSettingsScreen() {
  const [profile, setProfile] = useState<MyHostProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setProfile(await hostProfileApi.getMine());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load your settings.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const run = async (label: string, action: () => Promise<unknown>) => {
    setActing(true);
    try {
      await action();
      await load();
    } catch (err) {
      Alert.alert(label, err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setActing(false);
    }
  };

  if (error && !profile) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn’t load"
          description={error}
          actionLabel="Try again"
          onActionPress={load}
        />
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen edges={[]} scroll>
        <Card style={styles.card}>
          <Text style={styles.detail}>Loading your settings…</Text>
        </Card>
      </Screen>
    );
  }

  const visibility = VISIBILITY[profile.status] ?? VISIBILITY.DRAFT!;

  return (
    <Screen edges={[]} scroll>
      <Section title="Availability">
        <Card style={styles.card}>
          <View style={styles.statusRow}>
            <Text style={styles.statusLabel}>
              {profile.status === 'PUBLISHED' ? 'Accepting bookings' : 'Not accepting bookings'}
            </Text>
            <Badge label={visibility.label} tone={visibility.tone} />
          </View>
          <Text style={styles.detail}>{visibility.detail}</Text>

          {profile.status === 'PUBLISHED' ? (
            <Button
              title="Pause hosting"
              variant="secondary"
              onPress={() =>
                Alert.alert('Pause hosting?', 'You will be hidden until you resume.', [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Pause',
                    onPress: () =>
                      void run('Could not pause', () => hostProfileLifecycleApi.pause()),
                  },
                ])
              }
              disabled={acting}
              style={styles.cta}
            />
          ) : null}
          {profile.status === 'PAUSED' ? (
            <Button
              title="Resume hosting"
              onPress={() => void run('Could not resume', () => hostProfileLifecycleApi.resume())}
              loading={acting}
              style={styles.cta}
            />
          ) : null}
          {profile.status === 'DRAFT' && profile.canPublish ? (
            <Button
              title="Publish profile"
              onPress={() => void run('Could not publish', () => hostProfileLifecycleApi.publish())}
              loading={acting}
              style={styles.cta}
            />
          ) : null}
        </Card>
      </Section>

      <Section title="Profile visibility">
        <Card padded={false}>
          <ListItem
            leadingIcon="eye-outline"
            title="Visible in marketplace"
            value={profile.status === 'PUBLISHED' ? 'Yes' : 'No'}
            showChevron={false}
          />
          {profile.status === 'PUBLISHED' ? (
            <ListItem
              leadingIcon="eye-off-outline"
              title="Take profile offline"
              subtitle="Moves your profile back to draft"
              onPress={() =>
                Alert.alert(
                  'Take your profile offline?',
                  'It will return to draft and stop appearing anywhere.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Take offline',
                      style: 'destructive',
                      onPress: () =>
                        void run('Could not unpublish', () => hostProfileLifecycleApi.unpublish()),
                    },
                  ],
                )
              }
            />
          ) : null}
        </Card>
      </Section>

      <Section title="Coming soon">
        <Card padded={false}>
          <ListItem
            leadingIcon="airplane-outline"
            title="Vacation mode"
            subtitle="Schedule time away in advance"
            value="Soon"
            showChevron={false}
          />
          <ListItem
            leadingIcon="notifications-outline"
            title="Notification preferences"
            subtitle="Choose what reaches your phone"
            value="Soon"
            showChevron={false}
          />
        </Card>
      </Section>

      <Section title="Your host profile">
        <Card style={styles.card}>
          <Text style={styles.detail}>
            Host profiles cannot be deleted from the app — bookings, reviews and payment records
            depend on them. Contact support if you need to close your hosting account.
          </Text>
        </Card>
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusLabel: { ...typography.bodyStrong, color: colors.text, flexShrink: 1 },
  detail: { ...typography.subhead, color: colors.textSecondary },
  cta: { marginTop: spacing.md },
});
