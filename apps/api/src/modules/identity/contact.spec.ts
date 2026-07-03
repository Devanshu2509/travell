import { isValidContact, normalizeContact } from './contact';

describe('contact', () => {
  it('normalizes email to lowercase and trims whitespace', () => {
    expect(normalizeContact('EMAIL', '  Ada@Example.COM ')).toBe('ada@example.com');
  });

  it('trims phone numbers', () => {
    expect(normalizeContact('PHONE', ' +14155550123 ')).toBe('+14155550123');
  });

  it('accepts valid email and E.164 phone', () => {
    expect(isValidContact('EMAIL', 'ada@example.com')).toBe(true);
    expect(isValidContact('PHONE', '+14155550123')).toBe(true);
  });

  it('rejects malformed contacts', () => {
    expect(isValidContact('EMAIL', 'not-an-email')).toBe(false);
    expect(isValidContact('PHONE', '14155550123')).toBe(false); // missing '+'
    expect(isValidContact('PHONE', '+0155550123')).toBe(false); // leading zero
  });
});
