import { HttpStatus } from '@nestjs/common';

/**
 * Default, transport-level mapping from HTTP status to a stable error code.
 *
 * Domain-specific codes (e.g. AUTH_001, BOOK_001 from the API contract) are the
 * responsibility of domain exceptions, which may attach an explicit `code` to
 * their response body; the exception filter will prefer that code when present.
 * This mapping only provides sensible defaults for framework-level errors.
 */
export function defaultErrorCodeForStatus(status: number): string {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
    case HttpStatus.UNPROCESSABLE_ENTITY:
      return 'VAL_001';
    case HttpStatus.UNAUTHORIZED:
      return 'AUTH_001';
    case HttpStatus.FORBIDDEN:
      return 'PERM_001';
    case HttpStatus.NOT_FOUND:
      return 'NOT_FOUND';
    case HttpStatus.CONFLICT:
      return 'CONFLICT';
    case HttpStatus.TOO_MANY_REQUESTS:
      return 'RATE_LIMITED';
    case HttpStatus.SERVICE_UNAVAILABLE:
      return 'SERVICE_UNAVAILABLE';
    default:
      return status >= HttpStatus.INTERNAL_SERVER_ERROR ? 'INTERNAL_ERROR' : 'REQUEST_ERROR';
  }
}
