import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { VerifyEmailChangeDto } from './email.dto';
import { SetPasswordDto } from './set-password.dto';

describe('account DTO validation', () => {
  describe('VerifyEmailChangeDto', () => {
    it('accepts an email + 6-digit code', () => {
      expect(
        validateSync(plainToInstance(VerifyEmailChangeDto, { email: 'a@b.com', code: '123456' })),
      ).toHaveLength(0);
    });

    it('rejects a non 6-digit code', () => {
      expect(
        validateSync(plainToInstance(VerifyEmailChangeDto, { email: 'a@b.com', code: '12' }))
          .length,
      ).toBeGreaterThan(0);
    });

    it('rejects a missing email', () => {
      expect(
        validateSync(plainToInstance(VerifyEmailChangeDto, { code: '123456' })).length,
      ).toBeGreaterThan(0);
    });
  });

  describe('SetPasswordDto', () => {
    it('accepts a valid new password (no current)', () => {
      expect(
        validateSync(plainToInstance(SetPasswordDto, { newPassword: 'longenough1' })),
      ).toHaveLength(0);
    });

    it('accepts a current + new password', () => {
      expect(
        validateSync(
          plainToInstance(SetPasswordDto, { currentPassword: 'x', newPassword: 'longenough1' }),
        ),
      ).toHaveLength(0);
    });

    it('rejects a too-short new password', () => {
      expect(
        validateSync(plainToInstance(SetPasswordDto, { newPassword: 'short' })).length,
      ).toBeGreaterThan(0);
    });

    it('rejects a missing new password', () => {
      expect(validateSync(plainToInstance(SetPasswordDto, {})).length).toBeGreaterThan(0);
    });
  });
});
