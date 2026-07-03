import { Global, Module } from '@nestjs/common';

/**
 * Redis wiring placeholder (configuration only).
 *
 * Redis connection settings are validated and exposed through
 * `AppConfigService.redis`. Per the milestone scope, NO client is instantiated
 * and NO domain uses Redis yet. When Redis is first required — sessions,
 * distributed locking for booking concurrency, rate limiting, and ephemeral
 * workflow state (per the Infrastructure & Deployment doc) — a client provider
 * bound to `REDIS_CLIENT` will be added here, without changes to business logic.
 */
@Global()
@Module({})
export class RedisModule {}
