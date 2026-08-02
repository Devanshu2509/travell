import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import type { AdminRole } from '../../modules/administration/admin.schema';
import type { AuthenticatedAdmin } from './admin-jwt-payload';
import { ROLES_KEY } from './roles.decorator';

/**
 * Enforces the roles declared by {@link Roles}.
 *
 * Runs after {@link AdminJwtAuthGuard}, which puts the principal on the request.
 * Two deliberate choices:
 *
 * - A handler with no `@Roles(...)` is **denied**, not allowed. An admin API
 *   that defaults to open is one forgotten decorator away from a data leak.
 * - `SUPER_ADMIN` is not implicitly granted everything. Every endpoint lists the
 *   roles it accepts, including SUPER_ADMIN, so the permission model is readable
 *   from the controller rather than from a special case in here.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<AdminRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required || required.length === 0) {
      throw new ForbiddenException({
        code: 'ADMIN_ROLE_UNDECLARED',
        message: 'This endpoint does not declare the roles allowed to call it.',
      });
    }

    const request = context.switchToHttp().getRequest<Request & { admin?: AuthenticatedAdmin }>();
    const admin = request.admin;

    if (!admin) {
      throw new ForbiddenException({
        code: 'ADMIN_FORBIDDEN',
        message: 'Administrator authentication required.',
      });
    }

    if (!required.includes(admin.role)) {
      throw new ForbiddenException({
        code: 'ADMIN_FORBIDDEN',
        message: 'Your role does not have access to this resource.',
      });
    }

    return true;
  }
}
