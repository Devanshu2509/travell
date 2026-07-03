import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import { canAcceptGuidelines, stateAfterProfile } from './onboarding';
import { type NewUserRow, type UserRow, users } from './users.schema';

/** Which contact method a user authenticated with. */
export type ContactChannel = 'PHONE' | 'EMAIL';

export interface ProfileInput {
  fullName: string;
  dateOfBirth: string;
  languagesSpoken: string[];
  profilePictureUrl?: string;
}

/**
 * Owns the `users` table: lookups, account creation on first verified contact,
 * and onboarding profile transitions. No auth concerns live here.
 */
@Injectable()
export class UsersService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async findById(id: string): Promise<UserRow | null> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  async findByContact(channel: ContactChannel, identifier: string): Promise<UserRow | null> {
    const column = channel === 'PHONE' ? users.phone : users.email;
    const [row] = await this.db
      .select()
      .from(users)
      .where(and(eq(column, identifier), isNull(users.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  async createWithVerifiedContact(channel: ContactChannel, identifier: string): Promise<UserRow> {
    const now = Date.now();
    const values: NewUserRow =
      channel === 'PHONE'
        ? { phone: identifier, phoneVerifiedAt: now }
        : { email: identifier, emailVerifiedAt: now };
    const [row] = await this.db.insert(users).values(values).returning();
    return row!;
  }

  async completeProfile(id: string, input: ProfileInput): Promise<UserRow> {
    const user = await this.requireUser(id);
    const [row] = await this.db
      .update(users)
      .set({
        fullName: input.fullName,
        dateOfBirth: input.dateOfBirth,
        languagesSpoken: input.languagesSpoken,
        profilePictureUrl: input.profilePictureUrl ?? null,
        onboardingState: stateAfterProfile(user.onboardingState),
      })
      .where(eq(users.id, id))
      .returning();
    return row!;
  }

  async acceptGuidelines(id: string): Promise<UserRow> {
    const user = await this.requireUser(id);
    if (!canAcceptGuidelines(user.onboardingState)) {
      throw new BadRequestException({
        code: 'ONBOARDING_PROFILE_REQUIRED',
        message: 'Complete your profile before accepting the community guidelines.',
      });
    }
    const [row] = await this.db
      .update(users)
      .set({
        communityGuidelinesAcceptedAt: Date.now(),
        onboardingState: 'ONBOARDING_COMPLETED',
      })
      .where(eq(users.id, id))
      .returning();
    return row!;
  }

  private async requireUser(id: string): Promise<UserRow> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });
    }
    return user;
  }
}
