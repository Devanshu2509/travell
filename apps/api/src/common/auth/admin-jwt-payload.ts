import type { AdminRole } from '../../modules/administration/admin.schema';

/**
 * Claims carried by an admin access token.
 *
 * `typ` is belt-and-braces: admin tokens are already signed with a different
 * secret from the marketplace's, so an app token cannot verify here and an
 * admin token cannot verify there. The claim means that even if the two secrets
 * were ever misconfigured to the same value, a marketplace token still fails
 * the admin guard rather than silently authenticating as an operator.
 */
export const ADMIN_TOKEN_TYPE = 'admin';

export interface AdminAccessTokenPayload {
  sub: string;
  typ: typeof ADMIN_TOKEN_TYPE;
  role: AdminRole;
}

/** The authenticated admin principal attached to the request by the guard. */
export interface AuthenticatedAdmin {
  id: string;
  role: AdminRole;
}
