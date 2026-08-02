import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { PinoLogger } from 'nestjs-pino';

import type { ErrorResponse } from '../http/api-response.types';
import { defaultErrorCodeForStatus } from '../http/error-codes';

/**
 * Global exception filter.
 *
 * Converts any thrown error into the standard error envelope defined by the API
 * contract, maps HTTP status to a stable error code (domain exceptions may
 * override with their own `code`), logs appropriately, and never leaks internal
 * error details for unexpected (5xx) failures.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(AllExceptionsFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<{ id?: unknown }>();

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'Internal server error';
    let details: unknown;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = defaultErrorCodeForStatus(status);

      const response = exception.getResponse();
      if (typeof response === 'string') {
        message = response;
      } else if (response !== null && typeof response === 'object') {
        const body = response as Record<string, unknown>;
        if (typeof body.code === 'string') {
          code = body.code;
        }
        if (typeof body.message === 'string') {
          message = body.message;
        } else if (Array.isArray(body.message)) {
          // class-validator / ValidationPipe returns an array of messages.
          message = 'Validation failed';
          details = body.message;
        } else {
          message = exception.message;
        }
        // Domain exceptions may attach structured, client-safe details of their
        // own (e.g. the per-field reasons a profile can't be published yet).
        if (body.details !== undefined) {
          details = body.details;
        }
      } else {
        message = exception.message;
      }
    }

    const requestId = request.id ? String(request.id) : '';
    const payload: ErrorResponse = {
      status: 'error',
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
      meta: {
        request_id: requestId,
        timestamp: new Date().toISOString(),
      },
    };

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error({ err: exception, code, status, requestId }, 'Unhandled exception');
    } else {
      this.logger.warn({ code, status, requestId }, message);
    }

    httpAdapter.reply(ctx.getResponse(), payload, status);
  }
}
