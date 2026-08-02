import { BadRequestException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import { hashPassword, verifyPassword } from '../identity/account/password.util';
import { AdminTokenService, type AdminAuthTokens } from './admin-token.service';
import { admins, type AdminRow } from './admin.schema';

export interface AdminProfileResponse {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  name: string;
  role: AdminRow['role'];
  status: AdminRow['status'];
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminLoginResult {
  tokens: AdminAuthTokens;
  admin: AdminProfileResponse;
}

/**
 * Administrator accounts and their sessions.
 *
 * Password handling reuses `hashPassword` / `verifyPassword` from the identity
 * domain verbatim — scrypt with a per-password salt. There is no second hashing
 * implementation to keep in step, and an upgrade to the parameters lifts both
 * kinds of account at once.
 */
@Injectable()
export class AdminService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly tokens: AdminTokenService,
  ) {}

  async login(email: string, password: string): Promise<AdminLoginResult> {
    const [admin] = await this.db
      .select()
      .from(admins)
      .where(eq(admins.email, email.trim().toLowerCase()))
      .limit(1);

    // Verify against a dummy hash when the account does not exist so that a
    // missing email and a wrong password take the same time to answer, and
    // return the same message — neither should tell an attacker which it was.
    const stored = admin?.passwordHash ?? DUMMY_HASH;
    const ok = await verifyPassword(password, stored);

    if (!admin || !ok) {
      throw new UnauthorizedException({
        code: 'ADMIN_CREDENTIALS_INVALID',
        message: 'Email or password is incorrect.',
      });
    }

    // Checked after the password so a disabled account cannot be probed for.
    if (admin.status !== 'ACTIVE') {
      throw new UnauthorizedException({
        code: 'ADMIN_ACCOUNT_DISABLED',
        message: 'This administrator account has been disabled.',
      });
    }

    const now = Date.now();
    await this.db.update(admins).set({ lastLoginAt: now }).where(eq(admins.id, admin.id));

    return {
      tokens: await this.tokens.issue(admin.id, admin.role),
      admin: toAdminProfile({ ...admin, lastLoginAt: now }),
    };
  }

  async refresh(refreshToken: string): Promise<AdminLoginResult> {
    const { tokens, adminId } = await this.tokens.rotate(refreshToken);
    return { tokens, admin: await this.requireAdmin(adminId) };
  }

  async logout(adminId: string, refreshToken: string): Promise<void> {
    await this.tokens.revoke(adminId, refreshToken);
  }

  /** The signed-in administrator, re-read so a disabled account stops working. */
  async requireAdmin(adminId: string): Promise<AdminProfileResponse> {
    const row = await this.requireRow(adminId);
    return toAdminProfile(row);
  }

  /** Name only. Role and email are not editable by their owner — see the controller. */
  async updateName(
    adminId: string,
    input: { firstName: string; lastName: string },
  ): Promise<AdminProfileResponse> {
    await this.requireRow(adminId);
    const [updated] = await this.db
      .update(admins)
      .set({ firstName: input.firstName.trim(), lastName: input.lastName.trim() })
      .where(eq(admins.id, adminId))
      .returning();

    return toAdminProfile(updated!);
  }

  /**
   * Change your own password. Requires the current one, and revokes every other
   * session: if the change was prompted by a suspected compromise, leaving the
   * attacker's session alive would defeat the point.
   */
  async changePassword(
    adminId: string,
    input: { currentPassword: string; newPassword: string },
  ): Promise<void> {
    const row = await this.requireRow(adminId);

    if (!(await verifyPassword(input.currentPassword, row.passwordHash))) {
      throw new BadRequestException({
        code: 'ADMIN_PASSWORD_INCORRECT',
        message: 'Your current password is incorrect.',
      });
    }

    if (input.currentPassword === input.newPassword) {
      throw new BadRequestException({
        code: 'ADMIN_PASSWORD_UNCHANGED',
        message: 'Choose a password different from your current one.',
      });
    }

    await this.db
      .update(admins)
      .set({ passwordHash: await hashPassword(input.newPassword) })
      .where(eq(admins.id, adminId));

    await this.tokens.revokeAll(adminId);
  }

  private async requireRow(adminId: string): Promise<AdminRow> {
    const [row] = await this.db.select().from(admins).where(eq(admins.id, adminId)).limit(1);

    if (!row) {
      throw new UnauthorizedException({
        code: 'ADMIN_NOT_FOUND',
        message: 'This administrator account no longer exists.',
      });
    }
    if (row.status !== 'ACTIVE') {
      throw new UnauthorizedException({
        code: 'ADMIN_ACCOUNT_DISABLED',
        message: 'This administrator account has been disabled.',
      });
    }
    return row;
  }
}

/**
 * A well-formed scrypt hash of a value nobody knows, used to keep the failure
 * path constant-time for unknown emails.
 */
const DUMMY_HASH = 'scrypt$00000000000000000000000000000000$' + '0'.repeat(128);

export function toAdminProfile(row: AdminRow): AdminProfileResponse {
  return {
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    lastName: row.lastName,
    name: `${row.firstName} ${row.lastName}`.trim(),
    role: row.role,
    status: row.status,
    lastLoginAt: row.lastLoginAt === null ? null : new Date(row.lastLoginAt).toISOString(),
    createdAt: new Date(row.createdAt).toISOString(),
  };
}
