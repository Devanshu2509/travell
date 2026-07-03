/**
 * Dependency-injection tokens for the database layer.
 *
 * `DRIZZLE` — the Drizzle ORM instance (the query API domains will depend on).
 * `PG_CLIENT` — the underlying postgres.js connection pool (owned by the
 * database module for lifecycle management and low-level health checks).
 */
export const DRIZZLE = Symbol('DRIZZLE');
export const PG_CLIENT = Symbol('PG_CLIENT');
