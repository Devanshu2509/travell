import { Module } from '@nestjs/common';

/**
 * Root application module.
 *
 * Intentionally empty. Feature modules will be registered here as the
 * modular-monolith architecture is designed. No business logic yet.
 */
@Module({
  imports: [],
})
export class AppModule {}
