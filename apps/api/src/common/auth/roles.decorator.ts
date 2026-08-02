import { SetMetadata } from '@nestjs/common';

import type { AdminRole } from '../../modules/administration/admin.schema';

export const ROLES_KEY = 'admin-roles';

/**
 * Declares which admin roles may call a handler.
 *
 * Required on every admin route: {@link RolesGuard} denies any handler that
 * does not declare one, so a new endpoint added without thinking about
 * permissions fails closed instead of being open to every operator.
 */
export const Roles = (...roles: AdminRole[]) => SetMetadata(ROLES_KEY, roles);
