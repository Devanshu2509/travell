import { canAcceptGuidelines, stateAfterProfile } from './onboarding';

describe('onboarding state machine', () => {
  it('advances AUTHENTICATED to PROFILE_COMPLETED after profile completion', () => {
    expect(stateAfterProfile('AUTHENTICATED')).toBe('PROFILE_COMPLETED');
  });

  it('never moves backwards from a later state', () => {
    expect(stateAfterProfile('PROFILE_COMPLETED')).toBe('PROFILE_COMPLETED');
    expect(stateAfterProfile('ONBOARDING_COMPLETED')).toBe('ONBOARDING_COMPLETED');
  });

  it('allows accepting guidelines only once the profile is complete', () => {
    expect(canAcceptGuidelines('AUTHENTICATED')).toBe(false);
    expect(canAcceptGuidelines('PROFILE_COMPLETED')).toBe(true);
    expect(canAcceptGuidelines('ONBOARDING_COMPLETED')).toBe(true);
  });
});
