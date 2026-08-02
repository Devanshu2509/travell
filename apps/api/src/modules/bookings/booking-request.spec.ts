import { validateRequestDetails } from './booking-request';

describe('validateRequestDetails', () => {
  it('accepts a full, well-formed intent payload', () => {
    const result = validateRequestDetails({
      tripPurpose: 'Solo leisure',
      interests: ['hidden cafes', 'local food', 'photography spots'],
      dislikes: ['crowded places'],
      dietary: ['vegetarian'],
      specialRequests: 'I walk slowly — a relaxed pace would be great.',
    });
    expect(result.success).toBe(true);
    expect(result.data.interests).toEqual(['hidden cafes', 'local food', 'photography spots']);
  });

  it('treats an omitted payload as empty rather than invalid', () => {
    expect(validateRequestDetails(undefined)).toEqual({ success: true, data: {}, issues: [] });
    expect(validateRequestDetails({}).success).toBe(true);
  });

  it('trims free text', () => {
    const result = validateRequestDetails({ tripPurpose: '  Honeymoon  ' });
    expect(result.data.tripPurpose).toBe('Honeymoon');
  });

  it('rejects unknown keys so typos are not silently stored', () => {
    const result = validateRequestDetails({ intrests: ['food'] });
    expect(result.success).toBe(false);
    expect(result.issues.length).toBeGreaterThan(0);
  });

  it('rejects an over-long free-text field', () => {
    const result = validateRequestDetails({ specialRequests: 'x'.repeat(1001) });
    expect(result.success).toBe(false);
    expect(result.issues[0]?.path).toBe('specialRequests');
  });

  it('rejects too many interests', () => {
    const result = validateRequestDetails({
      interests: Array.from({ length: 16 }, (_, i) => `interest ${i}`),
    });
    expect(result.success).toBe(false);
    expect(result.issues[0]?.path).toBe('interests');
  });

  it('rejects an empty interest entry', () => {
    const result = validateRequestDetails({ interests: [''] });
    expect(result.success).toBe(false);
  });

  it('reports the offending field path', () => {
    const result = validateRequestDetails({ tripPurpose: 'x'.repeat(81) });
    expect(result.success).toBe(false);
    expect(result.issues[0]?.path).toBe('tripPurpose');
  });
});
