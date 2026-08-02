import {
  type HostProfileStatus,
  canTransition,
  isAcceptingBookings,
  isDiscoverable,
  nextStates,
} from './host-profile-status';

describe('host profile status machine', () => {
  it('lets a draft go live', () => {
    expect(canTransition('DRAFT', 'PUBLISHED')).toBe(true);
  });

  it('never lets a draft be paused — there is nothing to pause', () => {
    expect(canTransition('DRAFT', 'PAUSED')).toBe(false);
  });

  it('lets a live host take a break and come back', () => {
    expect(canTransition('PUBLISHED', 'PAUSED')).toBe(true);
    expect(canTransition('PAUSED', 'PUBLISHED')).toBe(true);
  });

  it('lets a live host withdraw to draft', () => {
    expect(canTransition('PUBLISHED', 'DRAFT')).toBe(true);
  });

  it('lets a paused profile withdraw all the way to draft', () => {
    expect(canTransition('PAUSED', 'DRAFT')).toBe(true);
  });

  it('rejects no-op transitions', () => {
    for (const status of ['DRAFT', 'PUBLISHED', 'PAUSED'] as HostProfileStatus[]) {
      expect(canTransition(status, status)).toBe(false);
    }
  });

  it('reports the moves available from each state', () => {
    expect(nextStates('DRAFT')).toEqual(['PUBLISHED']);
    expect(nextStates('PUBLISHED')).toEqual(['PAUSED', 'DRAFT']);
    expect(nextStates('PAUSED')).toEqual(['PUBLISHED', 'DRAFT']);
  });

  describe('marketplace visibility', () => {
    it('shows only published hosts', () => {
      expect(isDiscoverable('PUBLISHED')).toBe(true);
      expect(isDiscoverable('DRAFT')).toBe(false);
      expect(isDiscoverable('PAUSED')).toBe(false);
    });

    it('accepts bookings only while published', () => {
      expect(isAcceptingBookings('PUBLISHED')).toBe(true);
      expect(isAcceptingBookings('PAUSED')).toBe(false);
      expect(isAcceptingBookings('DRAFT')).toBe(false);
    });
  });
});
