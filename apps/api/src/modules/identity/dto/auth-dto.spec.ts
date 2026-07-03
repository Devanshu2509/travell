import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { PasswordLoginDto } from './password-login.dto';
import { RequestOtpDto } from './request-otp.dto';
import { VerifyOtpDto } from './verify-otp.dto';

describe('auth DTO validation', () => {
  it('accepts a valid OTP request', () => {
    const errors = validateSync(
      plainToInstance(RequestOtpDto, { channel: 'PHONE', identifier: '+14155550123' }),
    );
    expect(errors).toHaveLength(0);
  });

  it('rejects an unknown channel', () => {
    const errors = validateSync(
      plainToInstance(RequestOtpDto, { channel: 'FAX', identifier: 'x' }),
    );
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects a missing identifier', () => {
    const errors = validateSync(plainToInstance(RequestOtpDto, { channel: 'EMAIL' }));
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects a code that is not 6 digits', () => {
    const errors = validateSync(
      plainToInstance(VerifyOtpDto, { channel: 'EMAIL', identifier: 'a@b.com', code: '12' }),
    );
    expect(errors.length).toBeGreaterThan(0);
  });

  it('accepts a 6-digit code', () => {
    const errors = validateSync(
      plainToInstance(VerifyOtpDto, { channel: 'EMAIL', identifier: 'a@b.com', code: '123456' }),
    );
    expect(errors).toHaveLength(0);
  });

  it('accepts a valid password login', () => {
    const errors = validateSync(
      plainToInstance(PasswordLoginDto, { email: 'a@b.com', password: 'secret123' }),
    );
    expect(errors).toHaveLength(0);
  });

  it('rejects a password login with an invalid email', () => {
    const errors = validateSync(
      plainToInstance(PasswordLoginDto, { email: 'not-an-email', password: 'secret123' }),
    );
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects a password login with an empty password', () => {
    const errors = validateSync(
      plainToInstance(PasswordLoginDto, { email: 'a@b.com', password: '' }),
    );
    expect(errors.length).toBeGreaterThan(0);
  });
});
