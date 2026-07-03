import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module';
import { AppConfigService } from './config/app-config.service';

/**
 * Application entry point.
 *
 * Boots Nest with buffered logs, swaps in the pino structured logger, enables
 * graceful shutdown hooks (so the DB pool closes cleanly), applies the versioned
 * global route prefix (health is excluded so load balancers hit `/health`), and
 * listens on the configured port.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  app.setGlobalPrefix('api/v1', { exclude: ['health'] });

  const config = app.get(AppConfigService);
  await app.listen(config.port);

  app.get(Logger).log(`Travell API listening on port ${config.port}`, 'Bootstrap');
}

void bootstrap();
