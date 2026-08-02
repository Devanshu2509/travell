/** A requested time interval, already parsed from the wire format. */
export interface SlotInput {
  startsAt: Date;
  endsAt: Date;
}

export interface SlotIssue {
  index: number | null;
  message: string;
}

/** Guard rails for a single request. Host-configurable limits arrive with the availability engine. */
const MIN_SLOT_MINUTES = 30;
const MAX_SLOT_MINUTES = 12 * 60;
const MAX_SLOTS = 10;
const MIN_NOTICE_MINUTES = 60;

const minutesBetween = (a: Date, b: Date): number => (b.getTime() - a.getTime()) / 60_000;

/**
 * Validate the shape of a requested set of slots: each interval is well formed,
 * far enough ahead, within duration bounds, and no two overlap each other.
 *
 * This checks the *request itself* only. Whether the host is free — against
 * their published schedule and their other bookings — is the availability
 * engine's job (a later phase); overlap with other bookings is enforced by the
 * database exclusion constraint at acceptance time.
 */
export function validateSlots(slots: SlotInput[], now: Date = new Date()): SlotIssue[] {
  const issues: SlotIssue[] = [];

  if (slots.length === 0) {
    return [{ index: null, message: 'At least one time slot is required.' }];
  }
  if (slots.length > MAX_SLOTS) {
    return [{ index: null, message: `A booking cannot have more than ${MAX_SLOTS} slots.` }];
  }

  slots.forEach((slot, index) => {
    if (Number.isNaN(slot.startsAt.getTime()) || Number.isNaN(slot.endsAt.getTime())) {
      issues.push({ index, message: 'Slot times must be valid dates.' });
      return;
    }
    const duration = minutesBetween(slot.startsAt, slot.endsAt);
    if (duration <= 0) {
      issues.push({ index, message: 'Slot must end after it starts.' });
      return;
    }
    if (minutesBetween(now, slot.startsAt) < MIN_NOTICE_MINUTES) {
      issues.push({
        index,
        message: `Slots must start at least ${MIN_NOTICE_MINUTES} minutes from now.`,
      });
    }
    if (duration < MIN_SLOT_MINUTES) {
      issues.push({ index, message: `Slots must be at least ${MIN_SLOT_MINUTES} minutes long.` });
    }
    if (duration > MAX_SLOT_MINUTES) {
      issues.push({ index, message: `Slots cannot exceed ${MAX_SLOT_MINUTES / 60} hours.` });
    }
  });

  if (issues.length > 0) {
    return issues;
  }

  // Self-overlap: a traveller cannot request the same host twice at once.
  const ordered = [...slots].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  for (let i = 1; i < ordered.length; i++) {
    if (ordered[i]!.startsAt < ordered[i - 1]!.endsAt) {
      issues.push({ index: null, message: 'Requested slots overlap each other.' });
      break;
    }
  }

  return issues;
}

/** The booking envelope: earliest start and latest end across all slots. */
export function slotEnvelope(slots: SlotInput[]): { startsAt: Date; endsAt: Date } {
  const starts = slots.map((slot) => slot.startsAt.getTime());
  const ends = slots.map((slot) => slot.endsAt.getTime());
  return { startsAt: new Date(Math.min(...starts)), endsAt: new Date(Math.max(...ends)) };
}

/** Total requested minutes across every slot (excludes gaps between them). */
export function totalMinutes(slots: SlotInput[]): number {
  return slots.reduce((sum, slot) => sum + minutesBetween(slot.startsAt, slot.endsAt), 0);
}
