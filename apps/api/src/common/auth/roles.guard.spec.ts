import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { AdminRole } from '../../modules/administration/admin.schema';
import type { AuthenticatedAdmin } from './admin-jwt-payload';
import { RolesGuard } from './roles.guard';

/** Minimal ExecutionContext double — the guard only reads the request and metadata. */
function contextFor(admin?: AuthenticatedAdmin) {
  return {
    switchToHttp: () => ({ getRequest: () => ({ admin }) }),
    getHandler: () => () => undefined,
    getClass: () => class {},
  } as never;
}

function guardWith(required: AdminRole[] | undefined): RolesGuard {
  const reflector = new Reflector();
  jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(required);
  return new RolesGuard(reflector);
}

describe('RolesGuard', () => {
  it('allows an admin whose role is listed', () => {
    const guard = guardWith(['SUPER_ADMIN', 'HOST_REVIEWER']);
    expect(guard.canActivate(contextFor({ id: 'a1', role: 'HOST_REVIEWER' }))).toBe(true);
  });

  it('denies an admin whose role is not listed', () => {
    const guard = guardWith(['SUPER_ADMIN', 'HOST_REVIEWER']);
    expect(() => guard.canActivate(contextFor({ id: 'a1', role: 'SUPPORT' }))).toThrow(
      ForbiddenException,
    );
  });

  it('does not treat SUPER_ADMIN as a master key', () => {
    // Every endpoint lists the roles it accepts, including SUPER_ADMIN. An
    // implicit override would make the controller lie about who can call it.
    const guard = guardWith(['FINANCE']);
    expect(() => guard.canActivate(contextFor({ id: 'a1', role: 'SUPER_ADMIN' }))).toThrow(
      ForbiddenException,
    );
  });

  it('fails closed when a handler declares no roles', () => {
    const guard = guardWith(undefined);
    expect(() => guard.canActivate(contextFor({ id: 'a1', role: 'SUPER_ADMIN' }))).toThrow(
      /ADMIN_ROLE_UNDECLARED|does not declare/,
    );
  });

  it('fails closed on an empty role list', () => {
    const guard = guardWith([]);
    expect(() => guard.canActivate(contextFor({ id: 'a1', role: 'SUPER_ADMIN' }))).toThrow(
      ForbiddenException,
    );
  });

  it('denies when no admin was attached by the auth guard', () => {
    const guard = guardWith(['SUPER_ADMIN']);
    expect(() => guard.canActivate(contextFor(undefined))).toThrow(ForbiddenException);
  });
});
