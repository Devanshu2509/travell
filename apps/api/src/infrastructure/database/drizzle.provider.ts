import { type PostgresJsDatabase, drizzle } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';

import { AppConfigService } from '../../config/app-config.service';
import { DRIZZLE, PG_CLIENT } from './database.constants';
import { schema } from './schema';

/**
 * The typed Drizzle database instance domains depend on (via the DRIZZLE token).
 * Parameterized by the (currently empty) schema so it grows type-safety as
 * tables are added.
 */
export type Database = PostgresJsDatabase<typeof schema>;

/**
 * Either the connection pool or an open transaction.
 *
 * Methods that may need to join a caller's transaction take one of these and
 * default it to the pool, so an existing call site keeps its current behaviour
 * and a new one can pass `tx` to make several writes atomic. Deriving the
 * transaction type from `Database` keeps them in step automatically.
 */
export type DbExecutor = Database | Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * The underlying postgres.js connection pool. postgres.js connects lazily on
 * first query, so constructing this provider does not require the database to be
 * reachable at startup.
 */
export const pgClientProvider = {
  provide: PG_CLIENT,
  inject: [AppConfigService],
  useFactory: (config: AppConfigService): Sql =>
    postgres(config.database.url, {
      max: config.database.poolMax,
      ssl: config.database.ssl ? 'require' : false,
      onnotice: () => {
        /* suppress NOTICE chatter; real logging happens in the app layer */
      },
    }),
};

export const drizzleProvider = {
  provide: DRIZZLE,
  inject: [PG_CLIENT],
  useFactory: (client: Sql): Database => drizzle(client, { schema }),
};
