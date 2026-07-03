import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { useMemo, useState } from 'react';
import { Alert, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import type { UpdateProfileInput } from '../api/types';
import { usersApi } from '../api/users';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import type { ProfileStackParamList } from '../navigation/types';
import { colors, fontSize, radius, spacing } from '../theme/theme';

const LANGUAGES = [
  'English',
  'Spanish',
  'French',
  'German',
  'Hindi',
  'Arabic',
  'Mandarin',
  'Portuguese',
  'Japanese',
  'Italian',
];

const BIO_MAX = 500;

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDate(value: string | null): Date | null {
  if (!value) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }
  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day));
}

function sameLanguages(a: string[], b: string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  const set = new Set(b);
  return a.every((item) => set.has(item));
}

type Props = NativeStackScreenProps<ProfileStackParamList, 'EditProfile'>;

export function EditProfileScreen({ navigation }: Props) {
  const { user, setUser } = useAuth();

  const initialFullName = user?.fullName ?? '';
  const initialBio = user?.bio ?? '';
  const initialCity = user?.city ?? '';
  const initialCountry = user?.country ?? '';
  const initialDob = user?.dateOfBirth ?? null;
  const initialLanguages = useMemo(() => user?.languagesSpoken ?? [], [user]);

  const [fullName, setFullName] = useState(initialFullName);
  const [bio, setBio] = useState(initialBio);
  const [city, setCity] = useState(initialCity);
  const [country, setCountry] = useState(initialCountry);
  const [dob, setDob] = useState<Date | null>(parseDate(initialDob));
  const [languages, setLanguages] = useState<string[]>(initialLanguages);
  const [photoUri, setPhotoUri] = useState<string | null>(user?.profilePictureUrl ?? null);

  const [showPicker, setShowPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dobString = dob ? formatDate(dob) : null;

  const dirty =
    fullName.trim() !== initialFullName ||
    bio.trim() !== initialBio ||
    city.trim() !== initialCity ||
    country.trim() !== initialCountry ||
    dobString !== initialDob ||
    !sameLanguages(languages, initialLanguages);

  const canSave = dirty && fullName.trim().length > 0 && !saving;

  const toggleLanguage = (language: string) =>
    setLanguages((prev) =>
      prev.includes(language) ? prev.filter((item) => item !== language) : [...prev, language],
    );

  const onPickDate = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS !== 'ios') {
      setShowPicker(false);
    }
    if (event.type === 'set' && selected) {
      setDob(selected);
    }
  };

  const onPickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      if (asset) {
        setPhotoUri(asset.uri);
      }
    }
  };

  const onSave = async () => {
    if (fullName.trim().length === 0) {
      setError('Full name is required.');
      return;
    }
    setError(null);
    setSaving(true);

    // Send full name (required) plus only the fields that changed.
    const payload: UpdateProfileInput = { fullName: fullName.trim() };
    if (bio.trim() !== initialBio) {
      payload.bio = bio.trim();
    }
    if (city.trim() !== initialCity) {
      payload.city = city.trim();
    }
    if (country.trim() !== initialCountry) {
      payload.country = country.trim();
    }
    if (dobString !== initialDob && dobString) {
      payload.dateOfBirth = dobString;
    }
    if (!sameLanguages(languages, initialLanguages)) {
      payload.languagesSpoken = languages;
    }

    try {
      const updated = await usersApi.updateProfile(payload);
      setUser(updated);
      Alert.alert('Profile updated', 'Your changes have been saved.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your profile.');
      setSaving(false);
    }
  };

  return (
    <Screen edges={[]} scroll>
      <View style={styles.avatarSection}>
        <Pressable onPress={onPickPhoto} accessibilityRole="button">
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Text style={styles.avatarText}>Add{'\n'}photo</Text>
            </View>
          )}
        </Pressable>
        <Text style={styles.optional}>Tap to change photo (saved on your device only)</Text>
      </View>

      <TextField
        label="Full name"
        value={fullName}
        onChangeText={setFullName}
        placeholder="Ada Lovelace"
        autoCapitalize="words"
      />

      <TextField
        label="Bio"
        value={bio}
        onChangeText={(text) => setBio(text.slice(0, BIO_MAX))}
        placeholder="Tell locals a little about yourself"
        multiline
        maxLength={BIO_MAX}
        style={styles.bioInput}
      />
      <Text style={styles.counter}>
        {bio.length}/{BIO_MAX}
      </Text>

      <TextField label="City" value={city} onChangeText={setCity} placeholder="London" />
      <TextField
        label="Country"
        value={country}
        onChangeText={setCountry}
        placeholder="United Kingdom"
      />

      <Text style={styles.label}>Date of birth</Text>
      <Pressable
        onPress={() => setShowPicker(true)}
        style={styles.dateButton}
        accessibilityRole="button"
      >
        <Text style={[styles.dateText, !dob && styles.datePlaceholder]}>
          {dob ? formatDate(dob) : 'Select date'}
        </Text>
      </Pressable>
      {showPicker ? (
        <DateTimePicker
          value={dob ?? new Date(2000, 0, 1)}
          mode="date"
          maximumDate={new Date()}
          onChange={onPickDate}
        />
      ) : null}

      <Text style={[styles.label, styles.languagesLabel]}>Languages you speak</Text>
      <View style={styles.chips}>
        {LANGUAGES.map((language) => (
          <Chip
            key={language}
            label={language}
            selected={languages.includes(language)}
            onPress={() => toggleLanguage(language)}
          />
        ))}
      </View>

      <View style={styles.readonlyBlock}>
        <ReadonlyRow label="Email" value={user?.email} />
        <ReadonlyRow label="Phone" value={user?.phone} />
      </View>
      <Text style={styles.readonlyNote}>Email and phone are managed in your account settings.</Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        title="Save changes"
        onPress={onSave}
        loading={saving}
        disabled={!canSave}
        style={styles.save}
      />
    </Screen>
  );
}

function ReadonlyRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <View style={styles.readonlyRow}>
      <Text style={styles.readonlyLabel}>{label}</Text>
      <Text style={styles.readonlyValue}>{value ?? 'Not added'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatarSection: { alignItems: 'center', marginBottom: spacing.xl },
  avatar: { width: 96, height: 96, borderRadius: radius.pill },
  avatarPlaceholder: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.muted, fontSize: fontSize.sm, textAlign: 'center' },
  optional: {
    color: colors.muted,
    fontSize: fontSize.sm,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  bioInput: { minHeight: 88, textAlignVertical: 'top' },
  counter: {
    alignSelf: 'flex-end',
    color: colors.muted,
    fontSize: fontSize.sm,
    marginTop: -spacing.md,
    marginBottom: spacing.lg,
  },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.text, marginBottom: spacing.sm },
  dateButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginBottom: spacing.lg,
    backgroundColor: colors.white,
  },
  dateText: { fontSize: fontSize.md, color: colors.text },
  datePlaceholder: { color: colors.muted },
  languagesLabel: { marginTop: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xl },
  readonlyBlock: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  readonlyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  readonlyLabel: { fontSize: fontSize.md, color: colors.muted },
  readonlyValue: { fontSize: fontSize.md, color: colors.text },
  readonlyNote: { color: colors.muted, fontSize: fontSize.sm, marginTop: spacing.sm },
  error: { color: colors.danger, fontSize: fontSize.sm, marginTop: spacing.lg },
  save: { marginTop: spacing.xl },
});
