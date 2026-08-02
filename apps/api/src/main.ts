import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module';
import { AppConfigService } from './config/app-config.service';
import { DOCS_PATH, setupSwagger } from './infrastructure/openapi/swagger';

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

  // The admin panel is a separate origin, so it needs an explicit grant. An
  // allowlist rather than `*`: these endpoints carry bearer tokens, and any
  // origin being able to call them is not something to enable by default.
  if (config.corsOrigins.length > 0) {
    app.enableCors({
      origin: config.corsOrigins,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    });
  }

  // Registered after the global prefix so documented paths match real ones,
  // and before listen so the page is up the moment the port is.
  const docsEnabled = setupSwagger(app, config);

  await app.listen(config.port);

  app.get(Logger).log(`Travell API listening on port ${config.port}`, 'Bootstrap');
  if (docsEnabled) {
    app
      .get(Logger)
      .log(`API reference at http://localhost:${config.port}/${DOCS_PATH}`, 'Bootstrap');
  }
}

void bootstrap();
