import { Ionicons } from '@expo/vector-icons';
import type { RouteProp } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { sessionVerificationApi } from '../../api/sessionVerification';
import type { SessionVerification, VerificationPurpose } from '../../api/types';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { LoadingState } from '../../components/LoadingState';
import { Screen } from '../../components/Screen';
import { TextField } from '../../components/TextField';
import { colors, iconSize, radius, spacing, typography } from '../../theme/theme';

type Props = {
  route: RouteProp<
    { SessionVerification: { bookingId: string; purpose: VerificationPurpose } },
    'SessionVerification'
  >;
};

const COPY = {
  START: {
    title: 'Start the experience',
    intro: 'We sent a 6-digit code to your traveller. Ask them to read it out, then enter it here.',
    cta: 'Verify & start',
    done: 'Experience started',
  },
  END: {
    title: 'Finish the experience',
    intro: 'We sent a new code to your traveller. Ask them to read it out to confirm you’re done.',
    cta: 'Verify & complete',
    done: 'Experience completed',
  },
} as const;

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

/**
 * The host's side of the ceremony. The code is never shown here — it goes to the
 * traveller, and the host types back what the traveller reads out. That is the
 * whole point: completing this proves the two of them are together.
 */
export function SessionVerificationScreen({ route }: Props) {
  const { bookingId, purpose } = route.params;
  const navigation = useNavigation();
  const copy = COPY[purpose];

  const [verification, setVerification] = useState<SessionVerification | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const issue = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const issued =
        purpose === 'START'
          ? await sessionVerificationApi.startSession(bookingId)
          : await sessionVerificationApi.endSession(bookingId);
      setVerification(issued);
      setRemaining(issued.secondsRemaining);
      setCode('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t start this verification.');
    } finally {
      setLoading(false);
    }
  }, [bookingId, purpose]);

  useEffect(() => {
    void issue();
  }, [issue]);

  // Tick down from the server's value; the server stays the authority on expiry.
  useEffect(() => {
    if (!verification || verification.status !== 'ISSUED') return undefined;
    const timer = setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [verification]);

  const onVerify = async () => {
    setSubmitting(true);
    try {
      const settled =
        purpose === 'START'
          ? await sessionVerificationApi.verifyStart(bookingId, code.trim())
          : await sessionVerificationApi.verifyEnd(bookingId, code.trim());
      setVerification(settled);
      Alert.alert(copy.done, 'Verified — thanks!', [
        { text: 'Done', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      setCode('');
      Alert.alert(
        'Not verified',
        err instanceof ApiError ? err.message : 'Please check the code and try again.',
      );
      // Refresh so the attempts counter reflects the server's truth.
      void sessionVerificationApi
        .getActive(bookingId, purpose)
        .then((latest) => latest && setVerification(latest))
        .catch(() => undefined);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !verification) {
    return <LoadingState label="Preparing verification…" />;
  }

  if (error || !verification) {
    return (
      <Screen edges={[]}>
        <EmptyState
          icon="shield-outline"
          title="Verification unavailable"
          description={error ?? 'This booking cannot be verified right now.'}
          actionLabel="Try again"
          onActionPress={issue}
        />
      </Screen>
    );
  }

  const isLive = verification.status === 'ISSUED';
  const isVerified = verification.status === 'VERIFIED';
  const canSubmit = isLive && /^\d{6}$/.test(code.trim()) && !submitting;

  return (
    <Screen edges={[]} scroll>
      <Text style={styles.heading}>{copy.title}</Text>
      <Text style={styles.intro}>{copy.intro}</Text>

      <Card style={styles.travellerCard}>
        <View style={styles.travellerRow}>
          <Ionicons name="phone-portrait-outline" size={iconSize.md} color={colors.brand} />
          <Text style={styles.travellerText}>
            Only your traveller receives the code. Ask them to read it to you.
          </Text>
        </View>
      </Card>

      {isVerified ? (
        <Card style={styles.successCard}>
          <Ionicons name="checkmark-circle" size={iconSize.xl} color={colors.brand} />
          <Text style={styles.successText}>{copy.done}</Text>
        </Card>
      ) : (
        <>
          <TextField
            label="Traveller's code"
            value={code}
            onChangeText={(next) => setCode(next.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            keyboardType="number-pad"
            maxLength={6}
            style={styles.codeInput}
            editable={isLive}
          />

          <View style={styles.metaRow}>
            <Text style={styles.meta}>
              {isLive ? `Expires in ${formatCountdown(remaining)}` : 'This code is no longer valid'}
            </Text>
            <Text style={styles.meta}>
              {verification.attemptsRemaining} of {verification.maxAttempts} attempts left
            </Text>
          </View>

          <Button
            title={copy.cta}
            onPress={onVerify}
            loading={submitting}
            disabled={!canSubmit}
            style={styles.cta}
          />
          <Button
            title="Send a new code"
            variant="secondary"
            onPress={issue}
            disabled={submitting}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.h1, color: colors.text },
  intro: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  travellerCard: { marginTop: spacing.lg, backgroundColor: colors.surfaceAlt },
  travellerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  travellerText: { ...typography.subhead, color: colors.textSecondary, flex: 1 },
  codeInput: { ...typography.h2, letterSpacing: 8, textAlign: 'center' },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  meta: { ...typography.caption, color: colors.muted },
  cta: { marginBottom: spacing.md },
  successCard: {
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  successText: { ...typography.h3, color: colors.text },
});
