import { verifyPassword } from '../identity/account/password.util';
import { SUPER_ADMIN_SEED, seedAdmin } from './admin.seed';

/**
 * A stand-in for the two Drizzle calls `seedAdmin` makes. Small enough to be
 * obviously correct, and it keeps the seed's contract — "insert only when the
 * email is free" — testable without a database.
 */
function fakeDb(rows: { email: string; passwordHash: string }[]) {
  const inserted: Record<string, unknown>[] = [];
  const db = {
    select: () => ({
      from: () => ({
        where: () => ({
          // The real query filters by the seeded email; the fake stores one row.
          limit: () => Promise.resolve(rows.map((row) => ({ id: row.email }))),
        }),
      }),
    }),
    insert: () => ({
      values: (row: Record<string, unknown>) => {
        inserted.push(row);
        rows.push({ email: String(row.email), passwordHash: String(row.passwordHash) });
        return Promise.resolve();
      },
    }),
  };
  return { db: db as never, inserted };
}

describe('seedAdmin', () => {
  it('creates the administrator when none exists', async () => {
    const { db, inserted } = fakeDb([]);

    const result = await seedAdmin(db, SUPER_ADMIN_SEED);

    expect(result).toEqual({ email: 'admin@travell.com', created: true });
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      email: 'admin@travell.com',
      firstName: 'Platform',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
    });
  });

  it('never stores the password in plaintext', async () => {
    const { db, inserted } = fakeDb([]);
    await seedAdmin(db, SUPER_ADMIN_SEED);

    const hash = String(inserted[0]!.passwordHash);
    expect(hash).not.toContain(SUPER_ADMIN_SEED.password);
    expect(hash.startsWith('scrypt$')).toBe(true);
    await expect(verifyPassword(SUPER_ADMIN_SEED.password, hash)).resolves.toBe(true);
    await expect(verifyPassword('not-the-password', hash)).resolves.toBe(false);
  });

  it('is idempotent — a second run inserts nothing', async () => {
    const { db, inserted } = fakeDb([]);

    const first = await seedAdmin(db, SUPER_ADMIN_SEED);
    const second = await seedAdmin(db, SUPER_ADMIN_SEED);

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(inserted).toHaveLength(1);
  });

  it('leaves an existing account alone rather than resetting it', async () => {
    // An operator may have changed this password or disabled the account since;
    // re-seeding must not undo either.
    const { db, inserted } = fakeDb([
      { email: 'admin@travell.com', passwordHash: 'scrypt$existing$hash' },
    ]);

    const result = await seedAdmin(db, SUPER_ADMIN_SEED);

    expect(result.created).toBe(false);
    expect(inserted).toHaveLength(0);
  });

  it('normalises the email before checking', async () => {
    const { db, inserted } = fakeDb([]);
    await seedAdmin(db, { ...SUPER_ADMIN_SEED, email: '  Admin@Travell.COM ' });
    expect(inserted[0]!.email).toBe('admin@travell.com');
  });
});
