import { Inject, Injectable } from '@nestjs/common';
import { HealthIndicatorService, type HealthIndicatorResult } from '@nestjs/terminus';
import type { Sql } from 'postgres';

import { PG_CLIENT } from '../database.constants';

/**
 * Terminus health indicator that verifies PostgreSQL connectivity with a
 * lightweight `SELECT 1`.
 */
@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    @Inject(PG_CLIENT) private readonly client: Sql,
  ) {}

  async isHealthy(key: string): Promise<HealthIndicatorResult> {
    const indicator = this.healthIndicatorService.check(key);
    try {
      await this.client`select 1`;
      return indicator.up();
    } catch (error) {
      return indicator.down({
        message: error instanceof Error ? error.message : 'Database unreachable',
      });
    }
  }
}
