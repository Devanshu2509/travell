import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { UpdateProfileDto } from './update-profile.dto';

function validate(payload: unknown) {
  return validateSync(plainToInstance(UpdateProfileDto, payload));
}

describe('UpdateProfileDto validation', () => {
  it('accepts a minimal payload with just a full name', () => {
    expect(validate({ fullName: 'Ada Lovelace' })).toHaveLength(0);
  });

  it('accepts a full payload', () => {
    expect(
      validate({
        fullName: 'Ada Lovelace',
        bio: 'Mathematician and writer.',
        city: 'London',
        country: 'United Kingdom',
        dateOfBirth: '1990-12-10',
        languagesSpoken: ['English', 'French'],
      }),
    ).toHaveLength(0);
  });

  it('rejects a missing / empty full name', () => {
    expect(validate({}).length).toBeGreaterThan(0);
    expect(validate({ fullName: '   ' }).length).toBeGreaterThan(0);
  });

  it('rejects a bio over the maximum length', () => {
    expect(validate({ fullName: 'Ada', bio: 'x'.repeat(501) }).length).toBeGreaterThan(0);
  });

  it('rejects a date of birth in the future', () => {
    const future = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    expect(validate({ fullName: 'Ada', dateOfBirth: future }).length).toBeGreaterThan(0);
  });

  it('rejects duplicate languages', () => {
    expect(
      validate({ fullName: 'Ada', languagesSpoken: ['English', 'English'] }).length,
    ).toBeGreaterThan(0);
  });

  it('trims and drops empty strings from languages before validating', () => {
    const dto = plainToInstance(UpdateProfileDto, {
      fullName: 'Ada',
      languagesSpoken: ['English', '  ', ' French '],
    });
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.languagesSpoken).toEqual(['English', 'French']);
  });

  it('trims the full name', () => {
    const dto = plainToInstance(UpdateProfileDto, { fullName: '  Ada Lovelace  ' });
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.fullName).toBe('Ada Lovelace');
  });
});
