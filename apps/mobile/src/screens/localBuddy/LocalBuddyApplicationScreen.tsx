import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { discoverApi } from '../../api/discover';
import { localBuddyApi } from '../../api/localBuddy';
import type { ApplicationFormData, Category } from '../../api/types';
import { AnimatedPressable } from '../../components/AnimatedPressable';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { ProgressBar } from '../../components/ProgressBar';
import { Screen } from '../../components/Screen';
import type { ProfileStackParamList } from '../../navigation/types';
import { colors, iconSize, layout, radius, spacing, typography } from '../../theme/theme';
import { APPLICATION_STEPS, type StepKey, validateStep } from './applicationConfig';
import {
  AboutYouStep,
  AgreementsStep,
  EmergencyContactStep,
  ExperienceStep,
  HostingStep,
  ReviewStep,
  SocialsStep,
  VerificationStep,
} from './steps';

type Props = NativeStackScreenProps<ProfileStackParamList, 'LocalBuddyApplication'>;

export function LocalBuddyApplicationScreen({ navigation }: Props) {
  const [form, setForm] = useState<ApplicationFormData>({});
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stepIndex, setStepIndex] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    setLoading(true);
    try {
      const [application, discover] = await Promise.all([
        localBuddyApi.getApplication(),
        discoverApi.getDiscover().catch(() => null),
      ]);
      setForm(application.formData ?? {});
      setCompletedSteps(application.completedSteps ?? []);
      if (discover) setCategories(discover.specialties);
      const idx = APPLICATION_STEPS.indexOf((application.currentStep ?? 'aboutYou') as StepKey);
      setStepIndex(idx >= 0 ? idx : 0);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load your application.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const update = useCallback(
    (section: keyof ApplicationFormData, patch: Record<string, unknown>) => {
      setForm((prev) => ({ ...prev, [section]: { ...(prev[section] ?? {}), ...patch } }));
      setSaved(false);
    },
    [],
  );

  const stepKey = APPLICATION_STEPS[stepIndex]!;
  const isReview = stepKey === 'review';
  const total = APPLICATION_STEPS.length;

  const onNext = async () => {
    const validationError = isReview ? null : validateStep(stepKey, form);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);

    if (isReview) {
      await onSubmit();
      return;
    }

    const nextIndex = stepIndex + 1;
    const section = stepKey as keyof ApplicationFormData;
    const nextCompleted = Array.from(new Set([...completedSteps, stepKey]));
    try {
      setSaving(true);
      await localBuddyApi.saveStep({
        section,
        data: (form[section] ?? {}) as Record<string, unknown>,
        currentStep: APPLICATION_STEPS[nextIndex],
        completedSteps: nextCompleted,
      });
      setCompletedSteps(nextCompleted);
      setSaved(true);
      setStepIndex(nextIndex);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const onSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await localBuddyApi.submitApplication();
      navigation.goBack(); // hub refetches on focus and shows the waiting state
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit your application.');
    } finally {
      setSubmitting(false);
    }
  };

  const onBack = () => {
    setError(null);
    if (stepIndex === 0) {
      navigation.goBack();
    } else {
      setStepIndex(stepIndex - 1);
    }
  };

  if (loading) {
    return <LoadingState label="Loading your application…" />;
  }
  if (loadError) {
    return (
      <Screen>
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn’t load"
          description={loadError}
          actionLabel="Try again"
          onActionPress={load}
        />
      </Screen>
    );
  }

  return (
    <Screen edges={['top']} scroll>
      <View style={styles.topBar}>
        <AnimatedPressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={layout.hitSlop}
          style={styles.close}
        >
          <Ionicons name="close" size={iconSize.md} color={colors.text} />
        </AnimatedPressable>
        <Text style={styles.stepCount}>
          Step {stepIndex + 1} of {total}
        </Text>
        <Text style={styles.autosave}>{saving ? 'Saving…' : saved ? 'Saved' : ''}</Text>
      </View>
      <ProgressBar value={(stepIndex + 1) / total} style={styles.progress} />

      <View style={styles.content}>
        {stepKey === 'aboutYou' && <AboutYouStep form={form} update={update} />}
        {stepKey === 'hosting' && (
          <HostingStep form={form} update={update} categories={categories} />
        )}
        {stepKey === 'experience' && <ExperienceStep form={form} update={update} />}
        {stepKey === 'verification' && <VerificationStep form={form} update={update} />}
        {stepKey === 'emergencyContact' && <EmergencyContactStep form={form} update={update} />}
        {stepKey === 'socials' && <SocialsStep form={form} update={update} />}
        {stepKey === 'agreements' && <AgreementsStep form={form} update={update} />}
        {stepKey === 'review' && (
          <ReviewStep form={form} goToStep={(k) => setStepIndex(APPLICATION_STEPS.indexOf(k))} />
        )}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.footer}>
        {stepIndex > 0 ? (
          <View style={styles.footerButton}>
            <Button title="Back" variant="secondary" onPress={onBack} disabled={submitting} />
          </View>
        ) : null}
        <View style={styles.footerButton}>
          <Button
            title={isReview ? 'Submit application' : 'Next'}
            onPress={onNext}
            loading={saving || submitting}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCount: { ...typography.subhead, color: colors.textSecondary },
  autosave: { ...typography.caption, color: colors.muted, minWidth: 52, textAlign: 'right' },
  progress: { marginTop: spacing.md, marginBottom: spacing.xl },
  content: { marginBottom: spacing.lg },
  error: { ...typography.subhead, color: colors.danger, marginBottom: spacing.md },
  footer: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  footerButton: { flex: 1 },
});
