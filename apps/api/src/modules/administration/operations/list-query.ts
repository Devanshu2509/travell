import { type SQL, and, asc, desc, ilike, or, sql } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';

/**
 * The list contract every operations endpoint shares.
 *
 * Paging, sorting and searching are identical across seven modules, so they are
 * expressed once. Each module supplies only what is genuinely its own: which
 * columns are searchable, which are sortable, and how a row becomes a CSV line.
 */
export interface ListQuery {
  page: number;
  pageSize: number;
  search?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PagedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 200;

/** Rows an export may contain. High enough to be useful, bounded so one click cannot pull a table. */
export const MAX_EXPORT_ROWS = 5000;

export function toMeta(query: ListQuery, total: number): PaginationMeta {
  return {
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export function offsetOf(query: ListQuery): number {
  return (query.page - 1) * query.pageSize;
}

/**
 * A case-insensitive OR across the columns a module considers searchable.
 *
 * `ilike` rather than full-text: operators paste references and partial names,
 * and a prefix match on a handful of columns is both what they mean and cheap
 * enough at this size. A real search index is a later decision, not a different
 * API shape.
 */
export function searchAcross(columns: PgColumn[], term: string | undefined): SQL | undefined {
  const needle = term?.trim();
  if (!needle) return undefined;
  const pattern = `%${needle}%`;
  const clauses = columns.map((column) => ilike(column, pattern));
  return clauses.length === 1 ? clauses[0] : or(...clauses);
}

/**
 * Resolves `sortBy`/`sortDir` against the columns a module allows.
 *
 * An unknown column falls back to the default rather than erroring: a stale
 * bookmark should still open the list, and silently sorting by something the
 * caller did not ask for is worse than ignoring an unusable instruction.
 */
export function orderFrom(
  sortable: Record<string, PgColumn>,
  fallback: PgColumn,
  query: ListQuery,
): SQL {
  const column = (query.sortBy && sortable[query.sortBy]) || fallback;
  return query.sortDir === 'asc' ? asc(column) : desc(column);
}

/** Combines optional predicates; `undefined` entries drop out. */
export function allOf(...conditions: (SQL | undefined)[]): SQL | undefined {
  const present = conditions.filter((condition): condition is SQL => condition !== undefined);
  if (present.length === 0) return undefined;
  return present.length === 1 ? present[0] : and(...present);
}

export function countOver(): SQL<number> {
  return sql<number>`count(*) over ()`;
}

/* ---------------------------------- CSV ------------------------------------ */

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => string | number | null | undefined;
}

/**
 * Serialises rows to CSV.
 *
 * Values are always quoted and internal quotes doubled — an operator's free-text
 * note containing a comma must not shift every following column. Leading
 * `= + - @` are prefixed with a quote so a spreadsheet treats a crafted cell as
 * text rather than a formula.
 */
export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const escape = (raw: string | number | null | undefined): string => {
    if (raw === null || raw === undefined) return '""';
    const text = String(raw);
    const guarded = /^[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${guarded.replace(/"/g, '""')}"`;
  };

  const lines = [columns.map((column) => escape(column.header)).join(',')];
  for (const row of rows) {
    lines.push(columns.map((column) => escape(column.value(row))).join(','));
  }
  return lines.join('\r\n');
}

/** `hosts-2026-08-02.csv` — dated so a folder of exports stays sortable. */
export function csvFilename(module: string): string {
  return `${module}-${new Date().toISOString().slice(0, 10)}.csv`;
}

/* -------------------------------- mapping ---------------------------------- */

/** Epoch-ms (the project's audit-timestamp convention) → ISO, preserving null. */
export function toIso(value: number | null | undefined): string | null {
  return value === null || value === undefined ? null : new Date(value).toISOString();
}

/**
 * A filter date (`2026-08-02`) → epoch ms.
 *
 * `endOfDay` pushes to the last millisecond, because an operator filtering
 * "updated to 2 Aug" means the whole of the 2nd, not midnight at its start.
 */
export function toEpoch(value: string | undefined, endOfDay = false): number | null {
  if (!value) return null;
  const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

/**
 * A short, human-quotable handle derived from a uuid.
 *
 * Entities that predate the `TRV-` reference sequences have no stored reference
 * column, and deriving one gives operators something to read over the phone
 * without a migration or a second source of truth.
 *
 * Taken from the *end* of the uuid, not the start: these ids are uuidv7, whose
 * leading hex digits encode the creation timestamp, so a prefix renders
 * identically for every record created in the same few milliseconds. The first
 * version of this shipped as a prefix and made a whole page of applications read
 * `APP-019FC2CD`. The trailing digits are the random component.
 */
export function referenceFrom(prefix: string, id: string): string {
  return `${prefix}-${id.replace(/-/g, '').slice(-8).toUpperCase()}`;
}
