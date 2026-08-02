import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';

import { DRIZZLE } from '../../../infrastructure/database/database.constants';
import type { Database } from '../../../infrastructure/database/drizzle.provider';

/** Which part of the platform an entry came from. */
export const AUDIT_SOURCES = ['HOSTS', 'BOOKINGS', 'PAYMENTS', 'REVIEWS', 'CONVERSATIONS'] as const;

export type AuditSource = (typeof AUDIT_SOURCES)[number];

export interface AuditEntry {
  id: string;
  at: string;
  source: AuditSource;
  /** Raw event type as the producing domain wrote it, e.g. `APPROVED`. */
  type: string;
  /** Sentence-cased for the timeline, e.g. `Host approved`. */
  label: string;
  actorType: string;
  actorId: string | null;
  /** The human-facing identifier of the aggregate (`TRV-BKG-…`), when it has one. */
  reference: string | null;
  aggregateId: string;
  message: string | null;
  metadata: Record<string, unknown> | null;
}

export interface AuditQuery {
  page: number;
  pageSize: number;
  sources?: AuditSource[];
  /** Matches the event type, reference or message. */
  search?: string;
  /** Only entries whose actor is SYSTEM — the automated half of the timeline. */
  systemOnly?: boolean;
}

export interface AuditPage {
  items: AuditEntry[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

interface AuditRow extends Record<string, unknown> {
  id: string;
  created_at: string | number;
  source: AuditSource;
  type: string;
  actor_type: string;
  actor_id: string | null;
  reference: string | null;
  aggregate_id: string;
  message: string | null;
  metadata: Record<string, unknown> | null;
}

/**
 * The platform-wide activity trail.
 *
 * Reads the `*_events` tables the domains already write — nothing here produces
 * events, and nothing is synthesised. Each domain records its own transitions in
 * its own table; this view normalises them into one shape and orders them by
 * time so an operator can answer "what happened, and who did it" without
 * knowing which table to look in.
 *
 * The union is built in SQL rather than in five round trips so that ordering and
 * pagination happen once, in the database, over the whole set.
 */
@Injectable()
export class AuditService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(query: AuditQuery): Promise<AuditPage> {
    const sources = query.sources?.length ? query.sources : [...AUDIT_SOURCES];
    const offset = (query.page - 1) * query.pageSize;

    const union = this.unionFor(sources);
    const filters = this.filters(query);

    const rows = await this.db.execute<AuditRow>(sql`
      select * from (${union}) as audit
      where ${filters}
      order by audit.created_at desc
      limit ${query.pageSize} offset ${offset}
    `);

    const [counted] = await this.db.execute<{ total: number }>(sql`
      select count(*)::int as total from (${union}) as audit where ${filters}
    `);

    const total = counted?.total ?? 0;

    return {
      items: [...rows].map(toEntry),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    };
  }

  /** The newest few entries, for the dashboard's activity panel. */
  async recent(limit: number): Promise<AuditEntry[]> {
    const { items } = await this.list({ page: 1, pageSize: limit });
    return items;
  }

  private filters(query: AuditQuery) {
    const clauses = [sql`true`];

    if (query.systemOnly) {
      clauses.push(sql`audit.actor_type = 'SYSTEM'`);
    }

    if (query.search) {
      const needle = `%${query.search.trim().toLowerCase()}%`;
      clauses.push(sql`(
        lower(audit.type) like ${needle}
        or lower(coalesce(audit.reference, '')) like ${needle}
        or lower(coalesce(audit.message, '')) like ${needle}
      )`);
    }

    return sql.join(clauses, sql` and `);
  }

  /**
   * One SELECT per source, unioned. Each projects the same columns, joining the
   * aggregate only to pick up its human-facing reference.
   */
  private unionFor(sources: AuditSource[]) {
    const parts = sources.map((source) => SOURCE_QUERIES[source]);
    return sql.join(parts, sql` union all `);
  }
}

/**
 * Per-source projections into the shared audit shape.
 *
 * Host applications and host profiles are both "hosts" to an operator — one is
 * how someone becomes a host, the other is what they do afterwards — so they
 * union into a single source rather than splitting a concept the UI would only
 * have to rejoin.
 */
const SOURCE_QUERIES: Record<AuditSource, ReturnType<typeof sql>> = {
  HOSTS: sql`
    select e.id,
           e.created_at,
           'HOSTS' as source,
           e.type,
           e.actor_type,
           e.actor_id,
           null::text as reference,
           e.application_id as aggregate_id,
           e.message,
           null::jsonb as metadata
      from host_application_events e
    union all
    select e.id,
           e.created_at,
           'HOSTS' as source,
           e.type,
           e.actor_type,
           e.actor_id,
           p.display_name as reference,
           e.host_profile_id as aggregate_id,
           e.message,
           e.metadata
      from host_profile_events e
      join host_profiles p on p.id = e.host_profile_id
  `,
  BOOKINGS: sql`
    select e.id,
           e.created_at,
           'BOOKINGS' as source,
           e.type,
           e.actor_type,
           e.actor_id,
           b.reference as reference,
           e.booking_id as aggregate_id,
           e.message,
           e.metadata
      from booking_events e
      join bookings b on b.id = e.booking_id
  `,
  PAYMENTS: sql`
    select e.id,
           e.created_at,
           'PAYMENTS' as source,
           e.type,
           e.actor_type,
           e.actor_id,
           p.payment_reference as reference,
           e.payment_id as aggregate_id,
           e.message,
           null::jsonb as metadata
      from payment_events e
      join payments p on p.id = e.payment_id
  `,
  REVIEWS: sql`
    select e.id,
           e.created_at,
           'REVIEWS' as source,
           e.type,
           e.actor_type,
           e.actor_id,
           r.review_reference as reference,
           e.review_id as aggregate_id,
           e.message,
           e.metadata
      from review_events e
      join reviews r on r.id = e.review_id
  `,
  CONVERSATIONS: sql`
    select e.id,
           e.created_at,
           'CONVERSATIONS' as source,
           e.type,
           e.actor_type,
           e.actor_id,
           c.conversation_reference as reference,
           e.conversation_id as aggregate_id,
           e.message,
           e.metadata
      from conversation_events e
      join conversations c on c.id = e.conversation_id
  `,
};

/** `HOST_PROFILE_PUBLISHED` → `Host profile published`. */
function labelFor(source: AuditSource, type: string): string {
  const noun = SOURCE_NOUNS[source];
  const words = type.replace(/[_-]+/g, ' ').toLowerCase();
  const phrase = words.startsWith(noun.toLowerCase()) ? words : `${noun} ${words}`;
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}

const SOURCE_NOUNS: Record<AuditSource, string> = {
  HOSTS: 'Host',
  BOOKINGS: 'Booking',
  PAYMENTS: 'Payment',
  REVIEWS: 'Review',
  CONVERSATIONS: 'Conversation',
};

function toEntry(row: AuditRow): AuditEntry {
  return {
    id: row.id,
    at: new Date(Number(row.created_at)).toISOString(),
    source: row.source,
    type: row.type,
    label: labelFor(row.source, row.type),
    actorType: row.actor_type,
    actorId: row.actor_id,
    reference: row.reference,
    aggregateId: row.aggregate_id,
    message: row.message,
    metadata: row.metadata,
  };
}
