import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import { JwtAuthGuard } from './jwt-auth.guard';
import { AdminJwtAuthGuard } from './admin-jwt.guard';
import { ADMIN_TOKEN_TYPE } from './admin-jwt-payload';

const ADMIN_SECRET = 'admin-secret-at-least-16-chars';
const APP_SECRET = 'app-secret-at-least-16-chars';

const adminJwt = new JwtService({ secret: ADMIN_SECRET, signOptions: { expiresIn: 900 } });
const appJwt = new JwtService({ secret: APP_SECRET, signOptions: { expiresIn: 900 } });

function contextWith(token?: string) {
  const request: { headers: Record<string, string>; admin?: unknown; user?: unknown } = {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  };
  return {
    context: { switchToHttp: () => ({ getRequest: () => request }) } as never,
    request,
  };
}

describe('AdminJwtAuthGuard', () => {
  const guard = new AdminJwtAuthGuard(adminJwt);

  it('accepts an admin token and attaches id + role', async () => {
    const token = await adminJwt.signAsync({ sub: 'admin-1', typ: ADMIN_TOKEN_TYPE, role: 'OPS' });
    const { context, request } = contextWith(token);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.admin).toEqual({ id: 'admin-1', role: 'OPS' });
  });

  it('rejects a request with no token', async () => {
    const { context } = contextWith();
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  /* --- isolation: the two token families must not cross --- */

  it('rejects a marketplace token', async () => {
    const userToken = await appJwt.signAsync({ sub: 'user-1' });
    const { context } = contextWith(userToken);
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects a token signed with the admin secret but missing the admin type', async () => {
    // Defence in depth: even a correctly signed token must claim to be an admin
    // token, so a misconfiguration that shared one secret still fails closed.
    const token = await adminJwt.signAsync({ sub: 'user-1' });
    const { context } = contextWith(token);
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an admin token carrying no role', async () => {
    const token = await adminJwt.signAsync({ sub: 'admin-1', typ: ADMIN_TOKEN_TYPE });
    const { context } = contextWith(token);
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });
});

describe('JwtAuthGuard (marketplace)', () => {
  const guard = new JwtAuthGuard(appJwt);

  it('rejects an admin token', async () => {
    const adminToken = await adminJwt.signAsync({
      sub: 'admin-1',
      typ: ADMIN_TOKEN_TYPE,
      role: 'SUPER_ADMIN',
    });
    const { context } = contextWith(adminToken);
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('still accepts a marketplace token', async () => {
    const token = await appJwt.signAsync({ sub: 'user-1' });
    const { context, request } = contextWith(token);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({ id: 'user-1' });
  });
});
