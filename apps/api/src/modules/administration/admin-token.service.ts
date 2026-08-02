import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { and, eq, isNull } from 'drizzle-orm';

import { ADMIN_JWT } from '../../common/auth/admin-jwt.constants';
import {
  ADMIN_TOKEN_TYPE,
  type AdminAccessTokenPayload,
} from '../../common/auth/admin-jwt-payload';
import { AppConfigService } from '../../config/app-config.service';
import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import { generateRefreshToken, hashRefreshToken } from '../identity/tokens/token.util';
import { adminRefreshTokens, admins, type AdminRole } from './admin.schema';

export interface AdminAuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Admin sessions: stateless JWT access tokens plus opaque, DB-backed refresh
 * tokens that rotate on use.
 *
 * Structurally identical to {@link TokenService} and reusing its token
 * generation and hashing helpers, but bound to `admin_refresh_tokens` and the
 * admin signer. Rotation re-reads the admin row, so an operator disabled
 * mid-session cannot refresh their way into another 15 minutes of access.
 */
@Injectable()
export class AdminTokenService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(ADMIN_JWT) private readonly jwtService: JwtService,
    private readonly config: AppConfigService,
  ) {}

  async issue(adminId: string, role: AdminRole): Promise<AdminAuthTokens> {
    const payload: AdminAccessTokenPayload = { sub: adminId, typ: ADMIN_TOKEN_TYPE, role };
    const accessToken = await this.jwtService.signAsync(payload);

    const refreshToken = generateRefreshToken();
    await this.db.insert(adminRefreshTokens).values({
      adminId,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: Date.now() + this.config.adminAuth.refreshTtlDays * MS_PER_DAY,
    });

    return {
      accessToken,
      refreshToken,
      expiresInSeconds: this.config.adminAuth.accessTtlSeconds,
    };
  }

  /**
   * Exchange a refresh token for a fresh pair. The presented token is revoked
   * whether or not the exchange succeeds in issuing — a refresh token is
   * single-use by design.
   */
  async rotate(refreshToken: string): Promise<{ tokens: AdminAuthTokens; adminId: string }> {
    const now = Date.now();
    const [row] = await this.db
      .select()
      .from(adminRefreshTokens)
      .where(eq(adminRefreshTokens.tokenHash, hashRefreshToken(refreshToken)))
      .limit(1);

    if (!row || row.revokedAt !== null || row.expiresAt < now) {
      throw new UnauthorizedException({
        code: 'ADMIN_REFRESH_INVALID',
        message: 'Invalid or expired refresh token.',
      });
    }

    await this.db
      .update(adminRefreshTokens)
      .set({ revokedAt: now })
      .where(eq(adminRefreshTokens.id, row.id));

    // Re-read the account: a session must not outlive the operator's access.
    const [admin] = await this.db.select().from(admins).where(eq(admins.id, row.adminId)).limit(1);

    if (!admin || admin.status !== 'ACTIVE') {
      throw new UnauthorizedException({
        code: 'ADMIN_ACCOUNT_DISABLED',
        message: 'This administrator account is no longer active.',
      });
    }

    return { tokens: await this.issue(admin.id, admin.role), adminId: admin.id };
  }

  async revoke(adminId: string, refreshToken: string): Promise<void> {
    await this.db
      .update(adminRefreshTokens)
      .set({ revokedAt: Date.now() })
      .where(
        and(
          eq(adminRefreshTokens.adminId, adminId),
          eq(adminRefreshTokens.tokenHash, hashRefreshToken(refreshToken)),
          isNull(adminRefreshTokens.revokedAt),
        ),
      );
  }

  /** Revokes every live session for an admin — used when a password changes. */
  async revokeAll(adminId: string): Promise<void> {
    await this.db
      .update(adminRefreshTokens)
      .set({ revokedAt: Date.now() })
      .where(and(eq(adminRefreshTokens.adminId, adminId), isNull(adminRefreshTokens.revokedAt)));
  }
}
