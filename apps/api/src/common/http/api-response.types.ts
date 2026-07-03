/**
 * The canonical API response envelopes, per the API Design & Contracts document.
 * Every non-raw HTTP response is wrapped in one of these shapes.
 */

export interface ResponseMeta {
  request_id: string;
  timestamp: string;
}

export interface SuccessResponse<T> {
  status: 'success';
  data: T;
  meta: ResponseMeta;
}

export interface ErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export interface ErrorResponse {
  status: 'error';
  error: ErrorBody;
  meta: ResponseMeta;
}
