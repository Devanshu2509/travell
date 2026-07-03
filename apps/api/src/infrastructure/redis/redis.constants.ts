/**
 * Reserved dependency-injection token for the future Redis client.
 *
 * No client is bound to this token yet — Redis is configured but not used.
 */
export const REDIS_CLIENT = Symbol('REDIS_CLIENT');
