import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { CompleteProfileDto } from './complete-profile.dto';

const valid = {
  fullName: 'Ada Lovelace',
  dateOfBirth: '1990-12-10',
  languagesSpoken: ['en', 'fr'],
};

describe('CompleteProfileDto validation', () => {
  it('accepts a valid profile', () => {
    expect(validateSync(plainToInstance(CompleteProfileDto, valid))).toHaveLength(0);
  });

  it('rejects an empty full name', () => {
    expect(
      validateSync(plainToInstance(CompleteProfileDto, { ...valid, fullName: '' })).length,
    ).toBeGreaterThan(0);
  });

  it('rejects an invalid date of birth', () => {
    expect(
      validateSync(plainToInstance(CompleteProfileDto, { ...valid, dateOfBirth: 'not-a-date' }))
        .length,
    ).toBeGreaterThan(0);
  });

  it('rejects an empty languages list', () => {
    expect(
      validateSync(plainToInstance(CompleteProfileDto, { ...valid, languagesSpoken: [] })).length,
    ).toBeGreaterThan(0);
  });

  it('rejects a non-URL profile picture', () => {
    expect(
      validateSync(
        plainToInstance(CompleteProfileDto, { ...valid, profilePictureUrl: 'not a url' }),
      ).length,
    ).toBeGreaterThan(0);
  });
});
