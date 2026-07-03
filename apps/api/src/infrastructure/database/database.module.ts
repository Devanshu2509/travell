import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import type { Sql } from 'postgres';

import { AppConfigModule } from '../../config/config.module';
import { PG_CLIENT, DRIZZLE } from './database.constants';
import { drizzleProvider, pgClientProvider } from './drizzle.provider';

/**
 * Database module.
 *
 * Owns the PostgreSQL connection pool and exposes the Drizzle ORM instance
 * through dependency injection (the DRIZZLE token). Global, so any domain can
 * inject the database without re-importing this module. Closes the pool cleanly
 * on application shutdown.
 */
@Global()
@Module({
  imports: [AppConfigModule],
  providers: [pgClientProvider, drizzleProvider],
  exports: [DRIZZLE, PG_CLIENT],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(
    @Inject(PG_CLIENT) private readonly client: Sql,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(DatabaseModule.name);
  }

  async onApplicationShutdown(): Promise<void> {
    this.logger.info('Closing PostgreSQL connection pool');
    await this.client.end({ timeout: 5 });
  }
}
