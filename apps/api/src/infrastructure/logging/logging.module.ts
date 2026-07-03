import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { Global, Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';

import { AppConfigModule } from '../../config/config.module';
import { AppConfigService } from '../../config/app-config.service';

const REQUEST_ID_HEADER = 'x-request-id';

/**
 * Structured logging.
 *
 * Configures pino (via nestjs-pino) for JSON structured logs with per-request
 * correlation. Each request is assigned a `request_id` (honoring an inbound
 * `X-Request-Id` header when present) that is echoed on the response and is
 * available to the response interceptor and exception filter, giving
 * end-to-end traceability. Pretty-printing is enabled outside production.
 *
 * Exported globally so `PinoLogger` / `Logger` can be injected anywhere.
 */
@Global()
@Module({
  imports: [
    LoggerModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        pinoHttp: {
          level: config.log.level,
          genReqId: (req: IncomingMessage, res: ServerResponse): string => {
            const inbound = req.headers[REQUEST_ID_HEADER];
            const id = (Array.isArray(inbound) ? inbound[0] : inbound) ?? randomUUID();
            res.setHeader('X-Request-Id', id);
            return id;
          },
          autoLogging: true,
          redact: {
            paths: ['req.headers.authorization', 'req.headers.cookie'],
            remove: true,
          },
          transport: config.log.pretty
            ? { target: 'pino-pretty', options: { singleLine: true } }
            : undefined,
        },
      }),
    }),
  ],
  exports: [LoggerModule],
})
export class LoggingModule {}
