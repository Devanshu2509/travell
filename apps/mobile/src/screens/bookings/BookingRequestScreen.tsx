import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import type { RouteProp } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { bookingsApi } from '../../api/bookings';
import type { BookingDurationType, MeetingPreference } from '../../api/types';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { Screen } from '../../components/Screen';
import { Section } from '../../components/Section';
import { TextField } from '../../components/TextField';
import { DURATION_TYPE_LABELS, formatBookingDate, formatSlotRange } from '../../lib/booking';
import { colors, radius, spacing, typography } from '../../theme/theme';

type Props = {
  route: RouteProp<
    { BookingRequest: { hostId: string; hostName: string; experienceId?: string } },
    'BookingRequest'
  >;
};

/** How many hours each duration type requests. CUSTOM is driven by the picker. */
const DURATION_HOURS: Record<Exclude<BookingDurationType, 'CUSTOM' | 'MULTI_DAY'>, number> = {
  HOURLY: 3,
  HALF_DAY: 4,
  FULL_DAY: 8,
};

const DURATION_OPTIONS: BookingDurationType[] = ['HOURLY', 'HALF_DAY', 'FULL_DAY'];

const MEETING_OPTIONS: { value: MeetingPreference; label: string }[] = [
  { value: 'HOST_SUGGESTS', label: 'Host suggests' },
  { value: 'TRAVELLER_SUGGESTS', label: "I'll suggest" },
  { value: 'SPECIFIC_PLACE', label: 'Specific place' },
];

const INTEREST_OPTIONS = [
  'Hidden cafés',
  'Local food',
  'Photography spots',
  'Street markets',
  'History',
  'Nightlife',
  'Nature',
  'Art',
];

/** Tomorrow at 09:00 local — a sane default that always clears the notice window. */
function defaultStart(): Date {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return date;
}

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function BookingRequestScreen({ route }: Props) {
  const { hostId, hostName, experienceId } = route.params;
  const navigation = useNavigation();

  const [durationType, setDurationType] = useState<BookingDurationType>('HALF_DAY');
  const [startsAt, setStartsAt] = useState<Date>(defaultStart());
  const [showDate, setShowDate] = useState(false);
  const [showTime, setShowTime] = useState(false);
  const [adults, setAdults] = useState('1');
  const [children, setChildren] = useState('0');
  const [meetingPreference, setMeetingPreference] = useState<MeetingPreference>('HOST_SUGGESTS');
  const [meetingPointNote, setMeetingPointNote] = useState('');
  const [tripPurpose, setTripPurpose] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [specialRequests, setSpecialRequests] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const hours = DURATION_HOURS[durationType as keyof typeof DURATION_HOURS] ?? 4;
  const endsAt = new Date(startsAt.getTime() + hours * 60 * 60 * 1000);

  const onChangeDate = (_event: DateTimePickerEvent, picked?: Date) => {
    setShowDate(Platform.OS === 'ios');
    if (!picked) return;
    const next = new Date(startsAt);
    next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
    setStartsAt(next);
  };

  const onChangeTime = (_event: DateTimePickerEvent, picked?: Date) => {
    setShowTime(Platform.OS === 'ios');
    if (!picked) return;
    const next = new Date(startsAt);
    next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
    setStartsAt(next);
  };

  const onSubmit = async () => {
    const adultCount = Number(adults);
    if (!Number.isInteger(adultCount) || adultCount < 1) {
      Alert.alert('Check your group', 'There must be at least one adult.');
      return;
    }

    setSubmitting(true);
    try {
      await bookingsApi.create({
        hostId,
        experienceId,
        durationType,
        slots: [{ startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }],
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        adults: adultCount,
        children: Number(children) || 0,
        meetingPreference,
        meetingPointNote: meetingPointNote.trim() || undefined,
        requestDetails: {
          tripPurpose: tripPurpose.trim() || undefined,
          interests: interests.length > 0 ? interests : undefined,
          specialRequests: specialRequests.trim() || undefined,
        },
      });
      Alert.alert(
        'Request sent',
        `${hostName} has 48 hours to respond. You'll find it under Bookings.`,
        [{ text: 'Done', onPress: () => navigation.goBack() }],
      );
    } catch (err) {
      Alert.alert(
        'Could not send request',
        err instanceof ApiError ? err.message : 'Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen edges={[]} scroll>
      <Text style={styles.heading}>Request {hostName}</Text>
      <Text style={styles.subheading}>
        Tell {hostName} what you&apos;re hoping for. They&apos;ll accept or decline before anything
        is paid.
      </Text>

      <Section title="How long">
        <View style={styles.chips}>
          {DURATION_OPTIONS.map((option) => (
            <Chip
              key={option}
              label={DURATION_TYPE_LABELS[option]}
              selected={durationType === option}
              onPress={() => setDurationType(option)}
            />
          ))}
        </View>
      </Section>

      <Section title="When">
        <Pressable style={styles.picker} onPress={() => setShowDate(true)}>
          <Text style={styles.pickerLabel}>Date</Text>
          <Text style={styles.pickerValue}>{formatBookingDate(startsAt.toISOString())}</Text>
        </Pressable>
        <Pressable style={styles.picker} onPress={() => setShowTime(true)}>
          <Text style={styles.pickerLabel}>Time</Text>
          <Text style={styles.pickerValue}>
            {formatSlotRange(startsAt.toISOString(), endsAt.toISOString())}
          </Text>
        </Pressable>
        {showDate ? (
          <DateTimePicker
            value={startsAt}
            mode="date"
            minimumDate={new Date()}
            onChange={onChangeDate}
          />
        ) : null}
        {showTime ? <DateTimePicker value={startsAt} mode="time" onChange={onChangeTime} /> : null}
      </Section>

      <Section title="Who's coming">
        <View style={styles.row}>
          <View style={styles.rowItem}>
            <TextField
              label="Adults"
              value={adults}
              onChangeText={setAdults}
              keyboardType="number-pad"
            />
          </View>
          <View style={styles.rowItem}>
            <TextField
              label="Children"
              value={children}
              onChangeText={setChildren}
              keyboardType="number-pad"
            />
          </View>
        </View>
      </Section>

      <Section title="Where to meet">
        <View style={styles.chips}>
          {MEETING_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={meetingPreference === option.value}
              onPress={() => setMeetingPreference(option.value)}
            />
          ))}
        </View>
        {meetingPreference !== 'HOST_SUGGESTS' ? (
          <TextField
            label="Meeting point"
            value={meetingPointNote}
            onChangeText={setMeetingPointNote}
            placeholder="e.g. Near Kashmere Gate metro"
          />
        ) : null}
      </Section>

      <Section title="What you're after" subtitle="Helps your host plan the day">
        <TextField
          label="Trip purpose"
          value={tripPurpose}
          onChangeText={setTripPurpose}
          placeholder="e.g. Solo leisure, first time in the city"
        />
        <Text style={styles.fieldLabel}>Interests</Text>
        <View style={styles.chips}>
          {INTEREST_OPTIONS.map((interest) => (
            <Chip
              key={interest}
              label={interest}
              selected={interests.includes(interest)}
              onPress={() => setInterests(toggle(interests, interest))}
            />
          ))}
        </View>
        <TextField
          label="Anything else?"
          value={specialRequests}
          onChangeText={setSpecialRequests}
          placeholder="Accessibility needs, pace, dietary preferences…"
          multiline
          numberOfLines={4}
          style={styles.multiline}
        />
      </Section>

      <Button title="Send request" onPress={onSubmit} loading={submitting} style={styles.submit} />
      <Text style={styles.footnote}>
        No payment is taken now. You&apos;ll only pay once {hostName} accepts.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.h1, color: colors.text },
  subheading: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    marginBottom: spacing.sm,
  },
  pickerLabel: { ...typography.subhead, color: colors.textSecondary },
  pickerValue: { ...typography.bodyStrong, color: colors.text },
  row: { flexDirection: 'row', gap: spacing.md },
  rowItem: { flex: 1 },
  fieldLabel: { ...typography.label, color: colors.textSecondary, marginBottom: spacing.xs },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  submit: { marginTop: spacing.xl },
  footnote: {
    ...typography.caption,
    color: colors.muted,
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
});
