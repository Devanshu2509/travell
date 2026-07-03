import { SetMetadata, type CustomDecorator } from '@nestjs/common';

export const RAW_RESPONSE_KEY = 'raw_response';

/**
 * Marks a route handler (or controller) so the global ResponseInterceptor does
 * NOT wrap its return value in the standard success envelope. Useful for
 * responses that own their own shape, such as health checks.
 */
export const RawResponse = (): CustomDecorator => SetMetadata(RAW_RESPONSE_KEY, true);
