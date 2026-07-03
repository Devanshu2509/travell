import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

/**
 * drizzle-kit configuration (migration generation & execution).
 *
 * Points at the (currently empty) schema barrel and the migrations output
 * folder. Running `pnpm db:generate` now produces nothing because no tables are
 * defined yet — the wiring is in place for the first domain schema.
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/infrastructure/database/schema/index.ts',
  out: './src/infrastructure/database/migrations',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://travell:travell@localhost:5432/travell',
  },
});
