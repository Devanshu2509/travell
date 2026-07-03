import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService, type HealthCheckResult } from '@nestjs/terminus';

import { RawResponse } from '../common/decorators/raw-response.decorator';
import { DatabaseHealthIndicator } from '../infrastructure/database/health/database.health';

/**
 * Liveness/readiness endpoint for load balancers and orchestrators.
 *
 * Deliberately served at `/health` (excluded from the `/api/v1` global prefix)
 * and marked `@RawResponse()` so it returns Terminus's native health shape
 * rather than the standard success envelope.
 */
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: DatabaseHealthIndicator,
  ) {}

  @Get()
  @HealthCheck()
  @RawResponse()
  check(): Promise<HealthCheckResult> {
    return this.health.check([() => this.database.isHealthy('database')]);
  }
}
