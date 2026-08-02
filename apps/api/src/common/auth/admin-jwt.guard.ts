import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

import { ADMIN_JWT } from './admin-jwt.constants';
import {
  ADMIN_TOKEN_TYPE,
  type AdminAccessTokenPayload,
  type AuthenticatedAdmin,
} from './admin-jwt-payload';

/**
 * Authenticates an administrator from a Bearer token and attaches `{ id, role }`
 * to the request.
 *
 * The mirror image of {@link JwtAuthGuard}, deliberately kept as a separate
 * guard verifying with a separate {@link ADMIN_JWT} signer. It only
 * authenticates and carries the role claim; whether that role may perform the
 * action is {@link RolesGuard}'s job, and whether the account is still enabled
 * is re-checked against the database on every request that acts on state.
 */
@Injectable()
export class AdminJwtAuthGuard implements CanActivate {
  constructor(@Inject(ADMIN_JWT) private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { admin?: AuthenticatedAdmin }>();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException({
        code: 'ADMIN_TOKEN_MISSING',
        message: 'Administrator authentication required.',
      });
    }

    let payload: AdminAccessTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<AdminAccessTokenPayload>(token);
    } catch {
      throw new UnauthorizedException({
        code: 'ADMIN_TOKEN_INVALID',
        message: 'Invalid or expired administrator token.',
      });
    }

    if (payload.typ !== ADMIN_TOKEN_TYPE || !payload.sub || !payload.role) {
      throw new UnauthorizedException({
        code: 'ADMIN_TOKEN_INVALID',
        message: 'Invalid or expired administrator token.',
      });
    }

    request.admin = { id: payload.sub, role: payload.role };
    return true;
  }

  private extractToken(request: Request): string | null {
    const header = request.headers.authorization;
    if (!header) {
      return null;
    }
    const [scheme, value] = header.split(' ');
    return scheme === 'Bearer' && value ? value : null;
  }
}
