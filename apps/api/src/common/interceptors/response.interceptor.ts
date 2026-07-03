import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Observable, map } from 'rxjs';

import { RAW_RESPONSE_KEY } from '../decorators/raw-response.decorator';
import type { SuccessResponse } from '../http/api-response.types';

/**
 * Global response serialization.
 *
 * Wraps every successful HTTP response in the standard success envelope
 * (`status` / `data` / `meta`) defined by the API contract. Handlers marked
 * with `@RawResponse()` are passed through untouched.
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, SuccessResponse<T> | T> {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<SuccessResponse<T> | T> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const isRaw = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isRaw) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<{ id?: unknown }>();

    return next.handle().pipe(
      map((data) => ({
        status: 'success' as const,
        data: (data ?? null) as T,
        meta: {
          request_id: request.id ? String(request.id) : '',
          timestamp: new Date().toISOString(),
        },
      })),
    );
  }
}
