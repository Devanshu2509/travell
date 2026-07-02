import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

/**
 * Application entry point. Minimal bootstrap only — no global pipes, guards,
 * or middleware are configured yet. Those decisions belong with the
 * architecture design that follows.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const port = process.env.PORT ?? 3000;
  await app.listen(port);
}

void bootstrap();
