import { type ExecutionContext, createParamDecorator } from '@nestjs/common';

import type { AuthenticatedAdmin } from './admin-jwt-payload';

/**
 * Injects the administrator set by {@link AdminJwtAuthGuard}. Must only be used
 * on routes protected by that guard — the mirror of {@link CurrentUser}, and
 * separate from it so an admin route can never accidentally read a marketplace
 * principal.
 */
export const CurrentAdmin = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedAdmin => {
    const request = context.switchToHttp().getRequest<{ admin?: AuthenticatedAdmin }>();
    if (!request.admin) {
      throw new Error('CurrentAdmin used on a route without AdminJwtAuthGuard');
    }
    return request.admin;
  },
);
