import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { and, eq, isNull } from 'drizzle-orm';

import type { AccessTokenPayload } from '../../../common/auth/jwt-payload';
import { AppConfigService } from '../../../config/app-config.service';
import { DRIZZLE } from '../../../infrastructure/database/database.constants';
import type { Database } from '../../../infrastructure/database/drizzle.provider';
import { refreshTokens } from '../identity.schema';
import { generateRefreshToken, hashRefreshToken } from './token.util';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Issues stateless JWT access tokens and opaque, DB-backed refresh tokens.
 * Refresh rotates (old token revoked, new one issued); logout revokes.
 */
@Injectable()
export class TokenService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly jwtService: JwtService,
    private readonly config: AppConfigService,
  ) {}

  async issue(userId: string): Promise<AuthTokens> {
    const payload: AccessTokenPayload = { sub: userId };
    const accessToken = await this.jwtService.signAsync(payload);

    const refreshToken = generateRefreshToken();
    await this.db.insert(refreshTokens).values({
      userId,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: Date.now() + this.config.auth.refreshTtlDays * MS_PER_DAY,
    });

    return { accessToken, refreshToken, expiresInSeconds: this.config.auth.accessTtlSeconds };
  }

  async rotate(refreshToken: string): Promise<AuthTokens> {
    const now = Date.now();
    const [row] = await this.db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, hashRefreshToken(refreshToken)))
      .limit(1);

    if (!row || row.revokedAt !== null || row.expiresAt < now) {
      throw new UnauthorizedException({
        code: 'AUTH_REFRESH_INVALID',
        message: 'Invalid or expired refresh token.',
      });
    }

    await this.db.update(refreshTokens).set({ revokedAt: now }).where(eq(refreshTokens.id, row.id));

    return this.issue(row.userId);
  }

  async revoke(userId: string, refreshToken: string): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: Date.now() })
      .where(
        and(
          eq(refreshTokens.userId, userId),
          eq(refreshTokens.tokenHash, hashRefreshToken(refreshToken)),
          isNull(refreshTokens.revokedAt),
        ),
      );
  }
}
