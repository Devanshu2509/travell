import { slotEnvelope, totalMinutes, validateSlots } from './booking-slots';

const NOW = new Date('2026-06-01T10:00:00.000Z');
const at = (iso: string) => new Date(iso);
const slot = (start: string, end: string) => ({ startsAt: at(start), endsAt: at(end) });

/** A well-formed 3-hour slot, comfortably in the future. */
const valid = slot('2026-06-02T09:00:00.000Z', '2026-06-02T12:00:00.000Z');

describe('validateSlots', () => {
  it('accepts a single well-formed slot', () => {
    expect(validateSlots([valid], NOW)).toEqual([]);
  });

  it('accepts multiple non-overlapping slots on the same day', () => {
    const issues = validateSlots(
      [
        slot('2026-06-02T09:00:00.000Z', '2026-06-02T11:00:00.000Z'),
        slot('2026-06-02T14:00:00.000Z', '2026-06-02T16:00:00.000Z'),
      ],
      NOW,
    );
    expect(issues).toEqual([]);
  });

  it('accepts slots across multiple days', () => {
    const issues = validateSlots(
      [
        slot('2026-06-02T09:00:00.000Z', '2026-06-02T13:00:00.000Z'),
        slot('2026-06-03T09:00:00.000Z', '2026-06-03T13:00:00.000Z'),
      ],
      NOW,
    );
    expect(issues).toEqual([]);
  });

  it('requires at least one slot', () => {
    expect(validateSlots([], NOW)).toEqual([
      { index: null, message: 'At least one time slot is required.' },
    ]);
  });

  it('caps the number of slots', () => {
    const many = Array.from({ length: 11 }, (_, i) =>
      slot(`2026-06-${10 + i}T09:00:00.000Z`, `2026-06-${10 + i}T11:00:00.000Z`),
    );
    expect(validateSlots(many, NOW)[0]?.message).toContain('more than 10 slots');
  });

  it('rejects a slot that ends before it starts', () => {
    const issues = validateSlots(
      [slot('2026-06-02T12:00:00.000Z', '2026-06-02T09:00:00.000Z')],
      NOW,
    );
    expect(issues).toEqual([{ index: 0, message: 'Slot must end after it starts.' }]);
  });

  it('rejects a slot in the past', () => {
    const issues = validateSlots(
      [slot('2026-05-30T09:00:00.000Z', '2026-05-30T12:00:00.000Z')],
      NOW,
    );
    expect(issues[0]?.message).toContain('at least 60 minutes from now');
  });

  it('rejects a slot with too little notice', () => {
    const issues = validateSlots(
      [slot('2026-06-01T10:30:00.000Z', '2026-06-01T13:00:00.000Z')],
      NOW,
    );
    expect(issues[0]?.message).toContain('at least 60 minutes from now');
  });

  it('rejects a slot shorter than the minimum', () => {
    const issues = validateSlots(
      [slot('2026-06-02T09:00:00.000Z', '2026-06-02T09:15:00.000Z')],
      NOW,
    );
    expect(issues[0]?.message).toContain('at least 30 minutes long');
  });

  it('rejects a slot longer than the maximum', () => {
    const issues = validateSlots(
      [slot('2026-06-02T00:00:00.000Z', '2026-06-02T14:00:00.000Z')],
      NOW,
    );
    expect(issues[0]?.message).toContain('cannot exceed 12 hours');
  });

  it('rejects slots that overlap each other', () => {
    const issues = validateSlots(
      [
        slot('2026-06-02T09:00:00.000Z', '2026-06-02T12:00:00.000Z'),
        slot('2026-06-02T11:00:00.000Z', '2026-06-02T14:00:00.000Z'),
      ],
      NOW,
    );
    expect(issues).toEqual([{ index: null, message: 'Requested slots overlap each other.' }]);
  });

  it('treats back-to-back slots as non-overlapping', () => {
    const issues = validateSlots(
      [
        slot('2026-06-02T09:00:00.000Z', '2026-06-02T12:00:00.000Z'),
        slot('2026-06-02T12:00:00.000Z', '2026-06-02T15:00:00.000Z'),
      ],
      NOW,
    );
    expect(issues).toEqual([]);
  });

  it('rejects invalid dates', () => {
    const issues = validateSlots(
      [{ startsAt: new Date('nope'), endsAt: at('2026-06-02T12:00:00.000Z') }],
      NOW,
    );
    expect(issues).toEqual([{ index: 0, message: 'Slot times must be valid dates.' }]);
  });
});

describe('slotEnvelope', () => {
  it('spans the earliest start and the latest end', () => {
    const envelope = slotEnvelope([
      slot('2026-06-03T09:00:00.000Z', '2026-06-03T13:00:00.000Z'),
      slot('2026-06-02T14:00:00.000Z', '2026-06-02T16:00:00.000Z'),
    ]);
    expect(envelope.startsAt.toISOString()).toBe('2026-06-02T14:00:00.000Z');
    expect(envelope.endsAt.toISOString()).toBe('2026-06-03T13:00:00.000Z');
  });
});

describe('totalMinutes', () => {
  it('sums slot durations and ignores the gaps between them', () => {
    expect(
      totalMinutes([
        slot('2026-06-02T09:00:00.000Z', '2026-06-02T11:00:00.000Z'),
        slot('2026-06-02T15:00:00.000Z', '2026-06-02T16:30:00.000Z'),
      ]),
    ).toBe(210);
  });
});
