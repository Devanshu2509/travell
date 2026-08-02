import type { BookingDurationType, BookingStatus } from '../api/types';

type Tone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';

/** How each booking status is labelled and toned across every screen. */
export const BOOKING_STATUS_META: Record<BookingStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'Awaiting host', tone: 'warning' },
  ACCEPTED: { label: 'Accepted', tone: 'success' },
  PAYMENT_PROCESSING: { label: 'Payment processing', tone: 'brand' },
  CONFIRMED: { label: 'Confirmed', tone: 'success' },
  CHECK_IN_PENDING: { label: 'Ready to start', tone: 'brand' },
  IN_PROGRESS: { label: 'In progress', tone: 'brand' },
  CHECK_OUT_PENDING: { label: 'Wrapping up', tone: 'brand' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  REJECTED: { label: 'Declined', tone: 'danger' },
  EXPIRED: { label: 'Expired', tone: 'neutral' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'neutral' },
  PAYMENT_EXPIRED: { label: 'Payment expired', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  NO_SHOW: { label: 'No show', tone: 'danger' },
  DISPUTED: { label: 'Disputed', tone: 'danger' },
};

/** Statuses a booking can never leave — mirrors the server state machine. */
const TERMINAL_STATUSES: BookingStatus[] = [
  'COMPLETED',
  'REJECTED',
  'EXPIRED',
  'WITHDRAWN',
  'PAYMENT_EXPIRED',
  'CANCELLED',
  'NO_SHOW',
];

export function isTerminalBookingStatus(status: BookingStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export const DURATION_TYPE_LABELS: Record<BookingDurationType, string> = {
  HOURLY: 'A few hours',
  HALF_DAY: 'Half day',
  FULL_DAY: 'Full day',
  CUSTOM: 'Custom',
  MULTI_DAY: 'Multiple days',
};

/** Timeline event labels — mirrors the server's event types. */
export const BOOKING_EVENT_LABELS: Record<string, string> = {
  REQUESTED: 'Request sent',
  ACCEPTED: 'Accepted by host',
  REJECTED: 'Declined by host',
};

const dateFormat: Intl.DateTimeFormatOptions = {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
};
const timeFormat: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };

/** "Tue 2 Jun" */
export function formatBookingDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, dateFormat);
}

/** "9:00 AM – 12:00 PM" */
export function formatSlotRange(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt).toLocaleTimeString(undefined, timeFormat);
  const end = new Date(endsAt).toLocaleTimeString(undefined, timeFormat);
  return `${start} – ${end}`;
}

/** "Tue 2 Jun · 9:00 AM – 12:00 PM", or a date range when it spans days. */
export function formatBookingWhen(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const sameDay = start.toDateString() === end.toDateString();
  if (sameDay) {
    return `${formatBookingDate(startsAt)} · ${formatSlotRange(startsAt, endsAt)}`;
  }
  return `${formatBookingDate(startsAt)} – ${formatBookingDate(endsAt)}`;
}

/** "2 guests" / "1 guest" */
export function formatGuests(groupSize: number): string {
  return groupSize === 1 ? '1 guest' : `${groupSize} guests`;
}
