/**
 * The onboarding state machine.
 *
 *   AUTHENTICATED → PROFILE_COMPLETED → ONBOARDING_COMPLETED
 *
 * State is persisted so the mobile app can resume onboarding if interrupted.
 * Kept as plain functions — no workflow engine.
 */
export const ONBOARDING_STATES = [
  'AUTHENTICATED',
  'PROFILE_COMPLETED',
  'ONBOARDING_COMPLETED',
] as const;

export type OnboardingState = (typeof ONBOARDING_STATES)[number];

const ORDER: Record<OnboardingState, number> = {
  AUTHENTICATED: 0,
  PROFILE_COMPLETED: 1,
  ONBOARDING_COMPLETED: 2,
};

/** The state after completing the basic profile (never moves backwards). */
export function stateAfterProfile(current: OnboardingState): OnboardingState {
  return ORDER[current] > ORDER.AUTHENTICATED ? current : 'PROFILE_COMPLETED';
}

/** Guidelines can only be accepted once the basic profile is complete. */
export function canAcceptGuidelines(current: OnboardingState): boolean {
  return ORDER[current] >= ORDER.PROFILE_COMPLETED;
}
