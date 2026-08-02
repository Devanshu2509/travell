import type { HostProfileRow } from './host-profile.schema';

export type HostProfileStatus = HostProfileRow['status'];

/**
 * Publication lifecycle for a host profile.
 *
 * `DRAFT → PAUSED` is deliberately absent: pausing means "I'm live but taking a
 * break", which is meaningless for a profile that was never published. A draft
 * is already invisible, so the only move that makes sense is publishing it.
 *
 * `PUBLISHED ↔ PAUSED` both ways: a host stepping away must be able to come back
 * without re-earning publication. A paused host can also go all the way back to
 * draft — "I'm taking a break" often turns into "I want to rework this" — which
 * is the only route out of PAUSED other than resuming.
 */
const ALLOWED: Record<HostProfileStatus, HostProfileStatus[]> = {
  DRAFT: ['PUBLISHED'],
  PUBLISHED: ['PAUSED', 'DRAFT'],
  PAUSED: ['PUBLISHED', 'DRAFT'],
};

export function canTransition(from: HostProfileStatus, to: HostProfileStatus): boolean {
  return ALLOWED[from]?.includes(to) ?? false;
}

export function nextStates(from: HostProfileStatus): HostProfileStatus[] {
  return ALLOWED[from] ?? [];
}

/** Only a published profile is discoverable in the marketplace. */
export function isDiscoverable(status: HostProfileStatus): boolean {
  return status === 'PUBLISHED';
}

/** Whether the host is currently open to new booking requests. */
export function isAcceptingBookings(status: HostProfileStatus): boolean {
  return status === 'PUBLISHED';
}
