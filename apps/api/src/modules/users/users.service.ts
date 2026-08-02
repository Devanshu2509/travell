import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, inArray, isNull } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database, DbExecutor } from '../../infrastructure/database/drizzle.provider';
import { canAcceptGuidelines, stateAfterProfile } from './onboarding';
import { type NewUserRow, type UserRow, users } from './users.schema';

/** Which contact method a user authenticated with. */
export type ContactChannel = 'PHONE' | 'EMAIL';

export interface ProfileUpdate {
  fullName: string;
  bio?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  languagesSpoken?: string[];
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

  /** Batch lookup keyed by id — lets other domains resolve people without an N+1. */
  async findManyByIds(ids: string[]): Promise<Map<string, UserRow>> {
    if (ids.length === 0) {
      return new Map();
    }
    const rows = await this.db.select().from(users).where(inArray(users.id, ids));
    return new Map(rows.map((row) => [row.id, row]));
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

  /**
   * Partial profile update. `fullName` is always set; other fields are only
   * touched when present in the payload. An empty optional string clears the
   * field (stored as null) rather than being persisted as "". Onboarding state
   * advances on first completion and never moves backwards, so editing an
   * already-onboarded user preserves ONBOARDING_COMPLETED.
   */
  async updateProfile(id: string, input: ProfileUpdate): Promise<UserRow> {
    const user = await this.requireUser(id);

    const changes: Partial<NewUserRow> = {
      fullName: input.fullName,
      onboardingState: stateAfterProfile(user.onboardingState),
    };
    if (input.bio !== undefined) {
      changes.bio = input.bio === '' ? null : input.bio;
    }
    if (input.city !== undefined) {
      changes.city = input.city === '' ? null : input.city;
    }
    if (input.country !== undefined) {
      changes.country = input.country === '' ? null : input.country;
    }
    if (input.profilePictureUrl !== undefined) {
      changes.profilePictureUrl = input.profilePictureUrl === '' ? null : input.profilePictureUrl;
    }
    if (input.dateOfBirth !== undefined) {
      changes.dateOfBirth = input.dateOfBirth;
    }
    if (input.languagesSpoken !== undefined) {
      changes.languagesSpoken = input.languagesSpoken;
    }

    const [row] = await this.db.update(users).set(changes).where(eq(users.id, id)).returning();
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

  async setEmail(id: string, email: string): Promise<UserRow> {
    const [row] = await this.db
      .update(users)
      .set({ email, emailVerifiedAt: Date.now() })
      .where(eq(users.id, id))
      .returning();
    return row!;
  }

  async setPhone(id: string, phone: string): Promise<UserRow> {
    const [row] = await this.db
      .update(users)
      .set({ phone, phoneVerifiedAt: Date.now() })
      .where(eq(users.id, id))
      .returning();
    return row!;
  }

  async setPasswordHash(id: string, passwordHash: string): Promise<UserRow> {
    const [row] = await this.db
      .update(users)
      .set({ passwordHash })
      .where(eq(users.id, id))
      .returning();
    return row!;
  }

  /** Mark the user as an approved host. Idempotent. */
  async markAsHost(id: string, executor: DbExecutor = this.db): Promise<UserRow> {
    const [row] = await executor
      .update(users)
      .set({ hostStatus: 'APPROVED' })
      .where(eq(users.id, id))
      .returning();
    return row!;
  }

  async markDeletionRequested(id: string): Promise<UserRow> {
    const [row] = await this.db
      .update(users)
      .set({ deletionRequestedAt: Date.now() })
      .where(eq(users.id, id))
      .returning();
    return row!;
  }

  async requireUser(id: string): Promise<UserRow> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });
    }
    return user;
  }
}
