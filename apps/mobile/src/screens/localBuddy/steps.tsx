import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import type { ApplicationFormData, Category, IdType } from '../../api/types';
import { Chip } from '../../components/Chip';
import { TextField } from '../../components/TextField';
import { colors, iconSize, radius, spacing, typography } from '../../theme/theme';
import {
  AGREEMENT_ITEMS,
  ID_TYPES,
  LANGUAGES,
  STEP_TITLES,
  type StepKey,
} from './applicationConfig';

type Update = (section: keyof ApplicationFormData, patch: Record<string, unknown>) => void;

interface StepProps {
  form: ApplicationFormData;
  update: Update;
}

function StepHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

function toggle(list: string[] | undefined, value: string): string[] {
  const set = list ?? [];
  return set.includes(value) ? set.filter((v) => v !== value) : [...set, value];
}

export function AboutYouStep({ form, update }: StepProps) {
  const a = form.aboutYou ?? {};
  return (
    <View>
      <StepHeader title="Tell us about you" subtitle="This is what travelers will see first." />
      <TextField
        label="Display name"
        value={a.displayName ?? ''}
        onChangeText={(t) => update('aboutYou', { displayName: t })}
        placeholder="Aisha Khan"
        autoCapitalize="words"
      />
      <TextField
        label="Headline"
        value={a.headline ?? ''}
        onChangeText={(t) => update('aboutYou', { headline: t })}
        placeholder="Old Delhi born & raised — food is my language"
      />
      <TextField
        label="About yourself"
        value={a.about ?? ''}
        onChangeText={(t) => update('aboutYou', { about: t })}
        placeholder="Share your story, what you love about your city…"
        multiline
        style={styles.textarea}
      />
    </View>
  );
}

export function HostingStep({ form, update, categories }: StepProps & { categories: Category[] }) {
  const h = form.hosting ?? {};
  return (
    <View>
      <StepHeader title="Hosting information" subtitle="Where and what you'd love to host." />
      <TextField
        label="Primary city"
        value={h.primaryCity ?? ''}
        onChangeText={(t) => update('hosting', { primaryCity: t })}
        placeholder="Delhi"
      />
      <TextField
        label="Areas you know (comma separated)"
        value={(h.areas ?? []).join(', ')}
        onChangeText={(t) =>
          update('hosting', {
            areas: t
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          })
        }
        placeholder="Chandni Chowk, Old Delhi"
      />
      <Text style={styles.label}>Languages you speak</Text>
      <View style={styles.chips}>
        {LANGUAGES.map((lang) => (
          <Chip
            key={lang}
            label={lang}
            selected={(h.languages ?? []).includes(lang)}
            onPress={() => update('hosting', { languages: toggle(h.languages, lang) })}
          />
        ))}
      </View>
      <Text style={[styles.label, styles.labelGap]}>Categories you want to host</Text>
      <View style={styles.chips}>
        {categories.map((cat) => (
          <Chip
            key={cat.id}
            label={cat.name}
            selected={(h.categories ?? []).includes(cat.slug)}
            onPress={() => update('hosting', { categories: toggle(h.categories, cat.slug) })}
          />
        ))}
      </View>
    </View>
  );
}

export function ExperienceStep({ form, update }: StepProps) {
  const e = form.experience ?? {};
  return (
    <View>
      <StepHeader title="Your experience" subtitle="Help us understand your background." />
      <TextField
        label="Why do you want to become a Local Buddy?"
        value={e.motivation ?? ''}
        onChangeText={(t) => update('experience', { motivation: t })}
        placeholder="What excites you about hosting travelers?"
        multiline
        style={styles.textarea}
      />
      <TextField
        label="Previous hosting experience (optional)"
        value={e.previousHosting ?? ''}
        onChangeText={(t) => update('experience', { previousHosting: t })}
        placeholder="Tours, guiding, hosting friends…"
        multiline
        style={styles.textarea}
      />
      <TextField
        label="Approx. guests hosted (optional)"
        value={e.guestsHosted != null ? String(e.guestsHosted) : ''}
        onChangeText={(t) => {
          const n = t.replace(/\D/g, '');
          update('experience', { guestsHosted: n ? Number(n) : undefined });
        }}
        placeholder="e.g. 25"
        keyboardType="number-pad"
      />
    </View>
  );
}

function IdPhoto({ label, uri, onPick }: { label: string; uri?: string; onPick: () => void }) {
  return (
    <Pressable onPress={onPick} style={styles.upload} accessibilityRole="button">
      {uri ? (
        <Image source={{ uri }} style={styles.uploadImage} />
      ) : (
        <View style={styles.uploadEmpty}>
          <Ionicons name="camera-outline" size={iconSize.md} color={colors.muted} />
          <Text style={styles.uploadLabel}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

async function pickImage(): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return null;
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.6,
  });
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}

export function VerificationStep({ form, update }: StepProps) {
  // Verification is stored as a flexible document list; today we capture one
  // government ID (document 0) with type + front + back.
  const doc = form.verification?.documents?.[0] ?? {};
  const setDoc = (patch: Partial<typeof doc>) =>
    update('verification', { documents: [{ ...doc, ...patch, status: 'PENDING' }] });
  const pick = async (field: 'front' | 'back') => {
    const uri = await pickImage();
    if (uri) setDoc({ [field]: uri });
  };
  return (
    <View>
      <StepHeader
        title="Government verification"
        subtitle="For trust & safety. Your ID is never shown publicly."
      />
      <Text style={styles.label}>ID type</Text>
      <View style={styles.chips}>
        {ID_TYPES.map((t) => (
          <Chip
            key={t.value}
            label={t.label}
            selected={doc.type === t.value}
            onPress={() => setDoc({ type: t.value as IdType })}
          />
        ))}
      </View>
      <View style={styles.uploadRow}>
        <IdPhoto label="Front" uri={doc.front} onPick={() => pick('front')} />
        <IdPhoto label="Back" uri={doc.back} onPick={() => pick('back')} />
      </View>
    </View>
  );
}

export function EmergencyContactStep({ form, update }: StepProps) {
  const c = form.emergencyContact ?? {};
  return (
    <View>
      <StepHeader title="Emergency contact" subtitle="Someone we can reach in an emergency." />
      <TextField
        label="Full name"
        value={c.name ?? ''}
        onChangeText={(t) => update('emergencyContact', { name: t })}
        placeholder="Sam Khan"
        autoCapitalize="words"
      />
      <TextField
        label="Relationship"
        value={c.relationship ?? ''}
        onChangeText={(t) => update('emergencyContact', { relationship: t })}
        placeholder="Sibling"
      />
      <TextField
        label="Phone number"
        value={c.phone ?? ''}
        onChangeText={(t) => update('emergencyContact', { phone: t })}
        placeholder="+1 415 555 0123"
        keyboardType="phone-pad"
      />
    </View>
  );
}

export function SocialsStep({ form, update }: StepProps) {
  const s = form.socials ?? {};
  return (
    <View>
      <StepHeader title="Social links" subtitle="Optional — they help build trust." />
      <TextField
        label="Instagram"
        value={s.instagram ?? ''}
        onChangeText={(t) => update('socials', { instagram: t })}
        placeholder="@yourhandle"
        autoCapitalize="none"
      />
      <TextField
        label="YouTube"
        value={s.youtube ?? ''}
        onChangeText={(t) => update('socials', { youtube: t })}
        placeholder="channel link"
        autoCapitalize="none"
      />
      <TextField
        label="Website"
        value={s.website ?? ''}
        onChangeText={(t) => update('socials', { website: t })}
        placeholder="https://…"
        autoCapitalize="none"
      />
      <TextField
        label="LinkedIn"
        value={s.linkedin ?? ''}
        onChangeText={(t) => update('socials', { linkedin: t })}
        placeholder="profile link"
        autoCapitalize="none"
      />
    </View>
  );
}

function CheckRow({
  checked,
  label,
  onPress,
}: {
  checked: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.checkRow}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
    >
      <Ionicons
        name={checked ? 'checkbox' : 'square-outline'}
        size={iconSize.md}
        color={checked ? colors.brand : colors.muted}
      />
      <Text style={styles.checkLabel}>{label}</Text>
    </Pressable>
  );
}

export function AgreementsStep({ form, update }: StepProps) {
  const g = form.agreements ?? {};
  return (
    <View>
      <StepHeader title="Agreements" subtitle="Please review and accept to continue." />
      {AGREEMENT_ITEMS.map((item) => (
        <CheckRow
          key={item.key}
          checked={!!g[item.key]}
          label={item.label}
          onPress={() => update('agreements', { [item.key]: !g[item.key] })}
        />
      ))}
    </View>
  );
}

/** Read-only summary before submit, with jump-to-edit per section. */
export function ReviewStep({
  form,
  goToStep,
}: {
  form: ApplicationFormData;
  goToStep: (key: StepKey) => void;
}) {
  const rows: { key: StepKey; lines: string[] }[] = [
    {
      key: 'aboutYou',
      lines: [form.aboutYou?.displayName, form.aboutYou?.headline].filter(Boolean) as string[],
    },
    {
      key: 'hosting',
      lines: [
        form.hosting?.primaryCity,
        form.hosting?.languages?.join(', '),
        form.hosting?.categories?.join(', '),
      ].filter(Boolean) as string[],
    },
    { key: 'experience', lines: [form.experience?.motivation].filter(Boolean) as string[] },
    {
      key: 'verification',
      lines: [
        form.verification?.documents?.[0]?.type,
        form.verification?.documents?.[0]?.front ? 'ID uploaded' : '',
      ].filter(Boolean) as string[],
    },
    {
      key: 'emergencyContact',
      lines: [form.emergencyContact?.name, form.emergencyContact?.phone].filter(
        Boolean,
      ) as string[],
    },
    { key: 'agreements', lines: ['All agreements accepted'] },
  ];

  return (
    <View>
      <StepHeader title="Review & submit" subtitle="Check everything before submitting." />
      {rows.map((row) => (
        <View key={row.key} style={styles.reviewRow}>
          <View style={styles.reviewText}>
            <Text style={styles.reviewTitle}>{STEP_TITLES[row.key]}</Text>
            {row.lines.map((line, i) => (
              <Text key={i} style={styles.reviewLine} numberOfLines={1}>
                {line}
              </Text>
            ))}
          </View>
          <Pressable onPress={() => goToStep(row.key)} accessibilityRole="button">
            <Text style={styles.reviewEdit}>Edit</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: spacing.xl },
  title: { ...typography.h2, color: colors.text },
  subtitle: { ...typography.body, color: colors.muted, marginTop: spacing.xs },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.sm },
  labelGap: { marginTop: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  textarea: { minHeight: 96, textAlignVertical: 'top' },
  // Verification uploads
  uploadRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  upload: {
    flex: 1,
    height: 120,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  uploadEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  uploadLabel: { ...typography.caption, color: colors.muted },
  uploadImage: { width: '100%', height: '100%' },
  // Agreements
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  checkLabel: { ...typography.body, color: colors.text, flex: 1 },
  // Review
  reviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  reviewText: { flex: 1 },
  reviewTitle: { ...typography.bodyStrong, color: colors.text },
  reviewLine: { ...typography.caption, color: colors.muted, marginTop: 1 },
  reviewEdit: { ...typography.subhead, color: colors.brand, fontWeight: '600' },
});
