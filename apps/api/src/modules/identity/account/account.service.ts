import { BadRequestException, Injectable } from '@nestjs/common';

import type { UserRow } from '../../users/users.schema';
import { UsersService } from '../../users/users.service';
import { isValidContact, normalizeContact } from '../contact';
import type { OtpChannel } from '../otp/otp-sender';
import { OtpService } from '../otp/otp.service';
import { hashPassword, verifyPassword } from './password.util';

/**
 * Account-management use-cases: verifying and changing the email/phone via the
 * existing OTP infrastructure, setting/changing the password, and requesting
 * account deletion. Record mutations are delegated to UsersService (Users owns
 * the table); this service only orchestrates auth/credential concerns.
 */
@Injectable()
export class AccountService {
  constructor(
    private readonly otpService: OtpService,
    private readonly usersService: UsersService,
  ) {}

  async requestContactChange(userId: string, channel: OtpChannel, rawValue: string): Promise<void> {
    const identifier = this.normalizeOrThrow(channel, rawValue);
    const user = await this.usersService.requireUser(userId);

    const currentValue = channel === 'EMAIL' ? user.email : user.phone;
    if (currentValue === identifier) {
      throw new BadRequestException({
        code: 'CONTACT_UNCHANGED',
        message: `This is already your ${channel === 'EMAIL' ? 'email' : 'phone number'}.`,
      });
    }

    await this.assertNotTaken(channel, identifier, userId);
    await this.otpService.request(channel, identifier);
  }

  async verifyContactChange(
    userId: string,
    channel: OtpChannel,
    rawValue: string,
    code: string,
  ): Promise<UserRow> {
    const identifier = this.normalizeOrThrow(channel, rawValue);
    await this.assertNotTaken(channel, identifier, userId);
    await this.otpService.verifyAndConsume(channel, identifier, code);

    return channel === 'EMAIL'
      ? this.usersService.setEmail(userId, identifier)
      : this.usersService.setPhone(userId, identifier);
  }

  async setPassword(
    userId: string,
    currentPassword: string | undefined,
    newPassword: string,
  ): Promise<UserRow> {
    const user = await this.usersService.requireUser(userId);

    if (user.passwordHash) {
      if (!currentPassword) {
        throw new BadRequestException({
          code: 'CURRENT_PASSWORD_REQUIRED',
          message: 'Your current password is required to set a new one.',
        });
      }
      const matches = await verifyPassword(currentPassword, user.passwordHash);
      if (!matches) {
        throw new BadRequestException({
          code: 'INVALID_CURRENT_PASSWORD',
          message: 'Your current password is incorrect.',
        });
      }
    }

    return this.usersService.setPasswordHash(userId, await hashPassword(newPassword));
  }

  async requestDeletion(userId: string): Promise<UserRow> {
    return this.usersService.markDeletionRequested(userId);
  }

  private async assertNotTaken(
    channel: OtpChannel,
    identifier: string,
    userId: string,
  ): Promise<void> {
    const existing = await this.usersService.findByContact(channel, identifier);
    if (existing && existing.id !== userId) {
      throw new BadRequestException({
        code: channel === 'EMAIL' ? 'EMAIL_TAKEN' : 'PHONE_TAKEN',
        message: `That ${channel === 'EMAIL' ? 'email' : 'phone number'} is already in use.`,
      });
    }
  }

  private normalizeOrThrow(channel: OtpChannel, rawValue: string): string {
    const identifier = normalizeContact(channel, rawValue);
    if (!isValidContact(channel, identifier)) {
      throw new BadRequestException({
        code: 'VAL_001',
        message:
          channel === 'EMAIL'
            ? 'A valid email address is required.'
            : 'A valid phone number in E.164 format is required (e.g. +14155550123).',
      });
    }
    return identifier;
  }
}
