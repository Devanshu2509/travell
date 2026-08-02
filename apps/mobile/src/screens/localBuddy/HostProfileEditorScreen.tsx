import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { discoverApi } from '../../api/discover';
import { hostProfileApi } from '../../api/hostProfile';
import type { Category, MyHostProfile, UpdateHostProfileInput } from '../../api/types';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { Screen } from '../../components/Screen';
import { Section } from '../../components/Section';
import { TextField } from '../../components/TextField';
import { colors, radius, spacing, typography } from '../../theme/theme';

const LANGUAGE_OPTIONS = [
  'English',
  'Hindi',
  'Spanish',
  'French',
  'German',
  'Arabic',
  'Mandarin',
  'Portuguese',
  'Japanese',
  'Italian',
];

const DEFAULT_CURRENCY = 'INR';
const BIO_MAX = 1000;

/** Editable form state, kept as plain strings/arrays for the inputs. */
interface FormState {
  displayName: string;
  headline: string;
  bio: string;
  primaryCity: string;
  languages: string[];
  specialties: string[]; // category slugs
  priceMajor: string; // rupees as typed; converted to minor units on save
}

function toForm(profile: MyHostProfile): FormState {
  return {
    displayName: profile.displayName,
    headline: profile.headline,
    bio: profile.bio ?? '',
    primaryCity: profile.primaryCity,
    languages: profile.languages,
    specialties: profile.specialties.map((s) => s.slug),
    priceMajor: profile.fromPrice ? String(profile.fromPrice.amount / 100) : '',
  };
}

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function HostProfileEditorScreen() {
  // Registered in both the profile and host stacks; only goBack() is needed.
  const navigation = useNavigation();
  const [profile, setProfile] = useState<MyHostProfile | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [specialtyOptions, setSpecialtyOptions] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    setLoading(true);
    try {
      const [mine, discover] = await Promise.all([
        hostProfileApi.getMine(),
        discoverApi.getDiscover().catch(() => null),
      ]);
      setProfile(mine);
      setForm(toForm(mine));
      if (discover) setSpecialtyOptions(discover.specialties);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load your host profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const patch = (changes: Partial<FormState>) =>
    setForm((current) => (current ? { ...current, ...changes } : current));

  const buildPayload = (state: FormState): UpdateHostProfileInput => {
    const major = Number(state.priceMajor.replace(/[^\d.]/g, ''));
    return {
      displayName: state.displayName.trim(),
      headline: state.headline.trim(),
      bio: state.bio.trim(),
      primaryCity: state.primaryCity.trim(),
      languages: state.languages,
      specialties: state.specialties,
      fromPrice:
        state.priceMajor.trim() && Number.isFinite(major) && major > 0
          ? {
              amount: Math.round(major * 100),
              currency: profile?.fromPrice?.currency ?? DEFAULT_CURRENCY,
            }
          : null,
    };
  };

  /** Saves and returns the fresh profile, or null when the request failed. */
  const save = async (state: FormState): Promise<MyHostProfile | null> => {
    const updated = await hostProfileApi.update(buildPayload(state));
    setProfile(updated);
    setForm(toForm(updated));
    return updated;
  };

  const onSave = async () => {
    if (!form) return;
    setSaving(true);
    try {
      await save(form);
      Alert.alert('Saved', 'Your host profile has been updated.');
    } catch (err) {
      Alert.alert('Could not save', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // Publishing always saves first, so the host never publishes stale edits.
  const onPublish = async () => {
    if (!form) return;
    setPublishing(true);
    try {
      await save(form);
      const published = await hostProfileApi.publish();
      setProfile(published);
      setForm(toForm(published));
      Alert.alert('You’re live! 🎉', 'Your profile is now visible to travellers.', [
        { text: 'Done', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Could not publish. Please try again.';
      Alert.alert('Not ready to publish', message);
      // Refresh so the checklist reflects exactly what the server still wants.
      try {
        const latest = await hostProfileApi.getMine();
        setProfile(latest);
      } catch {
        // Keep the existing view; the alert already explained the failure.
      }
    } finally {
      setPublishing(false);
    }
  };

  if (loading && !profile) {
    return <LoadingState label="Loading your profile…" />;
  }

  if (loadError || !profile || !form) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon="cloud-offline-outline"
          title="Something went wrong"
          description={loadError ?? 'Your host profile is unavailable.'}
          actionLabel="Try again"
          onActionPress={load}
        />
      </Screen>
    );
  }

  const isPublished = profile.status === 'PUBLISHED';

  return (
    <Screen edges={[]} scroll>
      <View style={styles.header}>
        <Text style={styles.heading}>Your public profile</Text>
        <Badge
          label={isPublished ? 'Published' : 'Draft'}
          tone={isPublished ? 'success' : 'neutral'}
        />
      </View>
      <Text style={styles.subheading}>
        {isPublished
          ? 'Travellers can find you. Changes go live as soon as you save.'
          : 'Complete the details below, then publish to appear in the marketplace.'}
      </Text>

      {!isPublished && profile.completeness.missing.length > 0 ? (
        <Card style={styles.checklist}>
          <Text style={styles.checklistTitle}>Before you publish</Text>
          {profile.completeness.missing.map((issue) => (
            <Text key={issue.field} style={styles.checklistItem}>
              • {issue.hint}
            </Text>
          ))}
        </Card>
      ) : null}

      <Section title="About you">
        <TextField
          label="Display name"
          value={form.displayName}
          onChangeText={(displayName) => patch({ displayName })}
          placeholder="The name travellers will see"
        />
        <TextField
          label="Headline"
          value={form.headline}
          onChangeText={(headline) => patch({ headline })}
          placeholder="e.g. Old Delhi food & heritage walks"
        />
        <TextField
          label="Bio"
          value={form.bio}
          onChangeText={(bio) => patch({ bio })}
          placeholder="Tell travellers who you are and what you love showing people"
          multiline
          numberOfLines={5}
          maxLength={BIO_MAX}
          style={styles.multiline}
        />
        <Text style={styles.counter}>
          {form.bio.length}/{BIO_MAX}
        </Text>
      </Section>

      <Section title="Where you host">
        <TextField
          label="Primary city"
          value={form.primaryCity}
          onChangeText={(primaryCity) => patch({ primaryCity })}
          placeholder="e.g. Delhi"
        />
      </Section>

      <Section title="Languages" subtitle="Select every language you can host in">
        <View style={styles.chips}>
          {LANGUAGE_OPTIONS.map((language) => (
            <Chip
              key={language}
              label={language}
              selected={form.languages.includes(language)}
              onPress={() => patch({ languages: toggle(form.languages, language) })}
            />
          ))}
        </View>
      </Section>

      <Section title="Specialties" subtitle="What you're known for">
        <View style={styles.chips}>
          {specialtyOptions.map((specialty) => (
            <Chip
              key={specialty.id}
              label={specialty.name}
              selected={form.specialties.includes(specialty.slug)}
              onPress={() => patch({ specialties: toggle(form.specialties, specialty.slug) })}
            />
          ))}
        </View>
      </Section>

      <Section title="Pricing" subtitle="Shown as a “starting from” price">
        <TextField
          label="Starting price (₹)"
          value={form.priceMajor}
          onChangeText={(priceMajor) => patch({ priceMajor })}
          placeholder="e.g. 900"
          keyboardType="number-pad"
        />
      </Section>

      <Button title="Save changes" onPress={onSave} loading={saving} style={styles.save} />
      {!isPublished ? (
        <Button
          title="Publish profile"
          onPress={onPublish}
          loading={publishing}
          style={styles.publish}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heading: { ...typography.h1, color: colors.text, flexShrink: 1 },
  subheading: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  checklist: {
    marginTop: spacing.lg,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  checklistTitle: { ...typography.label, color: colors.textSecondary },
  checklistItem: { ...typography.subhead, color: colors.text },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  counter: { ...typography.caption, color: colors.muted, alignSelf: 'flex-end' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  save: { marginTop: spacing.xl },
  publish: { marginTop: spacing.md, marginBottom: spacing.xl },
});
