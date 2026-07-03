import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import { usersApi } from '../api/users';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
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

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function defaultDob(): Date {
  const date = new Date();
  date.setFullYear(date.getFullYear() - 18);
  return date;
}

export function CompleteProfileScreen() {
  const { setUser } = useAuth();

  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [languages, setLanguages] = useState<string[]>([]);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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

  const onSubmit = async () => {
    if (fullName.trim().length === 0) {
      setError('Please enter your full name.');
      return;
    }
    if (!dob) {
      setError('Please select your date of birth.');
      return;
    }
    if (languages.length === 0) {
      setError('Select at least one language you speak.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      // Note: the picked photo is previewed locally only — image upload needs a
      // storage endpoint that is out of scope for this milestone.
      const updated = await usersApi.completeProfile({
        fullName: fullName.trim(),
        dateOfBirth: formatDate(dob),
        languagesSpoken: languages,
      });
      setUser(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your profile.');
      setLoading(false);
    }
  };

  return (
    <Screen scroll>
      <Text style={styles.title}>Complete your profile</Text>
      <Text style={styles.subtitle}>Tell locals a little about yourself.</Text>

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
        <Text style={styles.optional}>Profile photo (optional)</Text>
      </View>

      <TextField
        label="Full name"
        value={fullName}
        onChangeText={setFullName}
        placeholder="Ada Lovelace"
        autoCapitalize="words"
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
          value={dob ?? defaultDob()}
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

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title="Continue" onPress={onSubmit} loading={loading} style={styles.submit} />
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
  optional: { color: colors.muted, fontSize: fontSize.sm, marginTop: spacing.sm },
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { color: colors.danger, fontSize: fontSize.sm, marginTop: spacing.lg },
  submit: { marginTop: spacing.xl },
});
