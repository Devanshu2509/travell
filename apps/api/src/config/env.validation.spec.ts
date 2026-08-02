import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  const base = {
    DATABASE_URL: 'postgres://user:pass@localhost:5432/travell',
    JWT_ACCESS_SECRET: 'test-access-secret-at-least-16',
    ADMIN_JWT_ACCESS_SECRET: 'test-admin-secret-at-least-16',
    OTP_HASH_SECRET: 'test-otp-secret-at-least-16-chars',
  };

  it('accepts a minimal valid environment and applies defaults', () => {
    const env = validateEnv({ ...base });

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.LOG_LEVEL).toBe('info');
    expect(env.DATABASE_POOL_MAX).toBe(10);
    expect(env.DATABASE_SSL).toBe(false);
    expect(env.REDIS_URL).toBe('redis://localhost:6379');
  });

  it('coerces numeric and boolean values provided as strings', () => {
    const env = validateEnv({
      ...base,
      PORT: '8080',
      DATABASE_POOL_MAX: '25',
      DATABASE_SSL: 'true',
    });

    expect(env.PORT).toBe(8080);
    expect(env.DATABASE_POOL_MAX).toBe(25);
    expect(env.DATABASE_SSL).toBe(true);
  });

  it('throws a descriptive error when DATABASE_URL is missing', () => {
    expect(() => validateEnv({})).toThrow(/Invalid environment configuration/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'staging' })).toThrow();
  });

  it('requires an admin JWT secret', () => {
    const { ADMIN_JWT_ACCESS_SECRET: _omitted, ...withoutAdminSecret } = base;
    expect(() => validateEnv(withoutAdminSecret)).toThrow(/ADMIN_JWT_ACCESS_SECRET/);
  });

  it('refuses to share one secret between admin and marketplace tokens', () => {
    expect(() => validateEnv({ ...base, ADMIN_JWT_ACCESS_SECRET: base.JWT_ACCESS_SECRET })).toThrow(
      /must differ/,
    );
  });

  it('defaults the admin token lifetimes', () => {
    const env = validateEnv({ ...base });
    expect(env.ADMIN_JWT_ACCESS_TTL_SECONDS).toBe(900);
    expect(env.ADMIN_JWT_REFRESH_TTL_DAYS).toBe(7);
  });
});
