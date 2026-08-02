/**
 * Injection token for the admin-only {@link JwtService}.
 *
 * A second signer instance, configured with `ADMIN_JWT_ACCESS_SECRET`. The
 * default `JwtService` stays bound to the marketplace secret so nothing can
 * accidentally sign an admin token with it.
 */
export const ADMIN_JWT = Symbol('ADMIN_JWT');
