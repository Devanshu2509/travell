import { JwtService } from '@nestjs/jwt';

import type { AccessTokenPayload } from '../../../common/auth/jwt-payload';

describe('access token (JWT) issuance', () => {
  const jwt = new JwtService({ secret: 'unit-test-secret', signOptions: { expiresIn: 900 } });

  it('signs and verifies a token carrying the subject claim', async () => {
    const payload: AccessTokenPayload = { sub: 'user-123' };
    const token = await jwt.signAsync(payload);

    const decoded = await jwt.verifyAsync<AccessTokenPayload>(token);
    expect(decoded.sub).toBe('user-123');
  });

  it('rejects a token signed with a different secret', async () => {
    const token = await jwt.signAsync({ sub: 'user-123' });
    const other = new JwtService({ secret: 'a-different-secret' });
    await expect(other.verifyAsync(token)).rejects.toBeDefined();
  });
});
