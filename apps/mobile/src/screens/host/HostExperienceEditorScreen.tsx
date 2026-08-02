import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { discoverApi } from '../../api/discover';
import { hostExperiencesApi } from '../../api/hostDashboard';
import type { Category, HostExperience, HostExperienceInput } from '../../api/types';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { Screen } from '../../components/Screen';
import { Section } from '../../components/Section';
import { TextField } from '../../components/TextField';
import type { HostStackParamList } from '../../navigation/types';
import { colors, spacing, typography } from '../../theme/theme';

type Props = NativeStackScreenProps<HostStackParamList, 'HostExperienceEditor'>;

const DEFAULT_CURRENCY = 'INR';
const MAX_IMAGES = 15;

interface FormState {
  title: string;
  shortDescription: string;
  fullDescription: string;
  coverImageUrl: string;
  categorySlug: string;
  city: string;
  country: string;
  durationHours: string;
  priceMajor: string;
  language: string;
  maxParticipants: string;
  meetingPoint: string;
}

const EMPTY: FormState = {
  title: '',
  shortDescription: '',
  fullDescription: '',
  coverImageUrl: '',
  categorySlug: '',
  city: '',
  country: 'India',
  durationHours: '3',
  priceMajor: '',
  language: 'English',
  maxParticipants: '8',
  meetingPoint: '',
};

function toForm(experience: HostExperience): FormState {
  return {
    title: experience.title,
    shortDescription: experience.shortDescription,
    fullDescription: '',
    coverImageUrl: experience.coverImageUrl,
    categorySlug: experience.category.slug,
    city: experience.city,
    country: experience.country,
    durationHours: String(experience.durationMinutes / 60),
    priceMajor: String(experience.price.amount / 100),
    language: experience.language,
    maxParticipants: String(experience.maxParticipants),
    meetingPoint: '',
  };
}

/** Create or edit one example experience. */
export function HostExperienceEditorScreen({ route, navigation }: Props) {
  const experienceId = route.params?.id;
  const isEditing = Boolean(experienceId);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [discover, existing] = await Promise.all([
        discoverApi.getDiscover().catch(() => null),
        experienceId
          ? hostExperiencesApi.list().then((all) => all.find((e) => e.id === experienceId) ?? null)
          : Promise.resolve(null),
      ]);
      if (discover) setCategories(discover.specialties);
      if (existing) setForm(toForm(existing));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load this experience.');
    } finally {
      setLoading(false);
    }
  }, [experienceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const patch = (changes: Partial<FormState>) => setForm((current) => ({ ...current, ...changes }));

  const onSave = async () => {
    const hours = Number(form.durationHours);
    const price = Number(form.priceMajor.replace(/[^\d.]/g, ''));

    if (!form.categorySlug) {
      Alert.alert('Choose a category', 'Pick the category this experience belongs to.');
      return;
    }
    if (!Number.isFinite(hours) || hours <= 0) {
      Alert.alert('Check the duration', 'Enter how many hours it lasts.');
      return;
    }

    const payload: HostExperienceInput = {
      title: form.title.trim(),
      shortDescription: form.shortDescription.trim(),
      fullDescription: form.fullDescription.trim() || null,
      coverImageUrl: form.coverImageUrl.trim(),
      galleryImages: [],
      categorySlug: form.categorySlug,
      city: form.city.trim(),
      country: form.country.trim(),
      durationMinutes: Math.round(hours * 60),
      price: {
        amount: Number.isFinite(price) ? Math.round(price * 100) : 0,
        currency: DEFAULT_CURRENCY,
      },
      language: form.language.trim(),
      maxParticipants: Number(form.maxParticipants) || 1,
      meetingPoint: form.meetingPoint.trim() || null,
      whatsIncluded: [],
      whatToBring: [],
      cancellationPolicy: null,
      safetyInformation: null,
    };

    setSaving(true);
    try {
      if (experienceId) {
        await hostExperiencesApi.update(experienceId, payload);
      } else {
        await hostExperiencesApi.create(payload);
      }
      navigation.goBack();
    } catch (err) {
      Alert.alert('Could not save', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState label="Loading…" />;
  }

  if (error) {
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

  return (
    <Screen edges={[]} scroll>
      <Section title="The basics">
        <TextField
          label="Title"
          value={form.title}
          onChangeText={(title) => patch({ title })}
          placeholder="e.g. Old Delhi Street Food Walk"
        />
        <TextField
          label="Short description"
          value={form.shortDescription}
          onChangeText={(shortDescription) => patch({ shortDescription })}
          placeholder="One line travellers will see on your profile"
        />
        <TextField
          label="Full description"
          value={form.fullDescription}
          onChangeText={(fullDescription) => patch({ fullDescription })}
          placeholder="What happens, and why it's worth it"
          multiline
          numberOfLines={5}
          style={styles.multiline}
        />
      </Section>

      <Section title="Category">
        <View style={styles.chips}>
          {categories.map((category) => (
            <Chip
              key={category.id}
              label={category.name}
              selected={form.categorySlug === category.slug}
              onPress={() => patch({ categorySlug: category.slug })}
            />
          ))}
        </View>
      </Section>

      <Section title="Where & how long">
        <View style={styles.row}>
          <View style={styles.rowItem}>
            <TextField label="City" value={form.city} onChangeText={(city) => patch({ city })} />
          </View>
          <View style={styles.rowItem}>
            <TextField
              label="Country"
              value={form.country}
              onChangeText={(country) => patch({ country })}
            />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.rowItem}>
            <TextField
              label="Hours"
              value={form.durationHours}
              onChangeText={(durationHours) => patch({ durationHours })}
              keyboardType="decimal-pad"
            />
          </View>
          <View style={styles.rowItem}>
            <TextField
              label="Max guests"
              value={form.maxParticipants}
              onChangeText={(maxParticipants) => patch({ maxParticipants })}
              keyboardType="number-pad"
            />
          </View>
        </View>
        <TextField
          label="Meeting point"
          value={form.meetingPoint}
          onChangeText={(meetingPoint) => patch({ meetingPoint })}
          placeholder="Where you usually start"
        />
      </Section>

      <Section title="Price & language">
        <View style={styles.row}>
          <View style={styles.rowItem}>
            <TextField
              label="Price per person (₹)"
              value={form.priceMajor}
              onChangeText={(priceMajor) => patch({ priceMajor })}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.rowItem}>
            <TextField
              label="Language"
              value={form.language}
              onChangeText={(language) => patch({ language })}
            />
          </View>
        </View>
      </Section>

      <Section
        title="Cover photo"
        subtitle={`Up to ${MAX_IMAGES} gallery images can be added later`}
      >
        <TextField
          label="Cover image URL"
          value={form.coverImageUrl}
          onChangeText={(coverImageUrl) => patch({ coverImageUrl })}
          placeholder="https://…"
          autoCapitalize="none"
        />
      </Section>

      <Button
        title={isEditing ? 'Save changes' : 'Add experience'}
        onPress={onSave}
        loading={saving}
        style={styles.save}
      />
      <Text style={styles.footnote}>
        Examples are part of your profile. Nothing is booked against them directly.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  rowItem: { flex: 1 },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  save: { marginTop: spacing.xl },
  footnote: {
    ...typography.caption,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
});
