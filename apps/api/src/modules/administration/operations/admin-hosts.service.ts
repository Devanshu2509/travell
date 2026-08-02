import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';

import { DRIZZLE } from '../../../infrastructure/database/database.constants';
import type { Database } from '../../../infrastructure/database/drizzle.provider';
import { bookings, type BookingRow } from '../../bookings/booking.schema';
import { conversations } from '../../conversations/conversation.schema';
import { categories, experiences } from '../../experiences/experiences.schema';
import {
  ACTIVE_BOOKING_STATUSES,
  HOST_STAT_SQL,
  computeBookingBreakdown,
  computeCompletionRate,
  computeGrossRevenue,
  computeResponsiveness,
} from '../../host-dashboard/host-statistics';
import { hostApplications } from '../../hosting/host-application.schema';
import type { HostProfileRow } from '../../hosts/host-profile.schema';
import { hostProfiles } from '../../hosts/host-profile.schema';
import { isAcceptingBookings, isDiscoverable, nextStates } from '../../hosts/host-profile-status';
import { hostSpecialties } from '../../hosts/host-specialty.schema';
import { HostsService } from '../../hosts/hosts.service';
import { computeReputation } from '../../trust/review-rules';
import { reviews } from '../../trust/review.schema';
import { users } from '../../users/users.schema';
import { runBulk, type BulkOutcome } from './bulk';
import {
  MAX_EXPORT_ROWS,
  csvFilename,
  offsetOf,
  referenceFrom,
  searchAcross,
  toCsv,
  toEpoch,
  toIso,
  toMeta,
  type CsvColumn,
  type ListQuery,
  type PagedResult,
} from './list-query';

/* ------------------------------ read models ------------------------------- */

export interface Money {
  amount: number;
  currency: string;
}

/** The person behind the profile. */
export interface HostOwnerSummary {
  userId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  /** The account's real host standing: `NONE`, `APPROVED` or `SUSPENDED`. */
  hostStatus: string;
  /** The two-value view the list filter uses. */
  verification: 'APPROVED' | 'PENDING';
  joinedAt: string;
}

export interface HostStatistics {
  averageRating: number | null;
  totalReviews: number;
  completedBookings: number;
  activeBookings: number;
  totalRevenue: Money | null;
  responseRatePercentage: number | null;
  completionRatePercentage: number | null;
}

export interface HostListItem {
  id: string;
  reference: string;
  displayName: string;
  headline: string;
  avatarUrl: string | null;
  status: HostProfileRow['status'];
  /** Derived from status by the domain's own helpers, never by the client. */
  discoverable: boolean;
  acceptingBookings: boolean;
  location: { city: string; country: string };
  owner: HostOwnerSummary;
  specialties: string[];
  statistics: HostStatistics;
  createdAt: string;
  updatedAt: string;
}

/** What an operator may do to this host right now. */
export type HostAction = 'PAUSE' | 'RESUME' | 'UNPUBLISH' | 'REPUBLISH';

export interface HostExperienceSummary {
  id: string;
  title: string;
  status: string;
  city: string;
  price: Money;
  durationMinutes: number;
  createdAt: string;
}

export interface HostReviewSummary {
  averageRating: number | null;
  totalReviews: number;
  recommendationPercentage: number | null;
  categoryAverages: {
    communication: number | null;
    friendliness: number | null;
    knowledge: number | null;
    punctuality: number | null;
  };
  /** The most recent few, so an operator can read the actual complaints. */
  recent: {
    id: string;
    reference: string;
    rating: number;
    status: string;
    comment: string | null;
    createdAt: string;
  }[];
}

export interface HostBookingsSummary {
  total: number;
  pendingRequests: number;
  active: number;
  completed: number;
  cancelled: number;
  /** The next sessions this host must show up for. */
  upcoming: {
    id: string;
    reference: string;
    status: string;
    startsAt: string;
    endsAt: string;
    groupSize: number;
  }[];
}

export interface HostTimelineEntry {
  id: string;
  at: string;
  source: 'PROFILE' | 'APPLICATION' | 'BOOKING' | 'PAYMENT' | 'REVIEW' | 'CONVERSATION';
  type: string;
  actorType: string;
  actorId: string | null;
  fromStatus: string | null;
  toStatus: string | null;
  message: string | null;
  /** The aggregate's human-facing reference, when it has one. */
  reference: string | null;
}

export interface HostDetail extends HostListItem {
  profile: {
    bio: string | null;
    cities: string[];
    languages: string[];
    galleryImages: string[];
    heroImageUrl: string;
    yearsOfExperience: number | null;
    meetingPointNotes: string | null;
    socials: Record<string, unknown> | null;
    fromPrice: Money | null;
    trending: boolean;
    /** Set-up progress, computed by the host domain — the publish gate. */
    completeness: { percentage: number; complete: boolean; missing: string[] };
  };
  experiences: HostExperienceSummary[];
  reviews: HostReviewSummary;
  bookings: HostBookingsSummary;
  revenue: {
    completedGross: Money | null;
    averageBookingValue: Money | null;
  };
  /** How fast this host answers requests. The list only carries the rate. */
  responsiveness: { responseRatePercentage: number | null; averageResponseMinutes: number | null };
  conversations: { total: number; active: number };
  /**
   * Availability is not modelled yet. Explicitly `null` rather than absent, so
   * the client renders "not available" instead of silently omitting a section
   * an operator was told to check.
   */
  availability: null;
  /** The application this host came from, for cross-navigation. */
  application: { id: string; reference: string; status: string; decidedAt: string | null } | null;
  timeline: HostTimelineEntry[];
  availableActions: HostAction[];
}

export interface HostFilters {
  status?: string[];
  verification?: 'APPROVED' | 'PENDING';
  specialty?: string;
  city?: string;
  country?: string;
  ratingMin?: number;
  ratingMax?: number;
  responseRateMin?: number;
  responseRateMax?: number;
  createdFrom?: string;
  createdTo?: string;
  discoverable?: boolean;
  acceptingBookings?: boolean;
}

/**
 * Sortable columns.
 *
 * The performance columns are the SQL mirrors from `host-statistics`, which is
 * the whole reason they exist: sorting thousands of hosts by revenue has to
 * happen in the database.
 */
const SORTABLE = {
  createdAt: hostProfiles.createdAt,
  updatedAt: hostProfiles.updatedAt,
  displayName: hostProfiles.displayName,
  status: hostProfiles.status,
  rating: HOST_STAT_SQL.averageRating,
  completedBookings: HOST_STAT_SQL.completedBookings,
  totalRevenue: HOST_STAT_SQL.totalRevenue,
  responseRate: HOST_STAT_SQL.responseRate,
  completionRate: HOST_STAT_SQL.completionRate,
} as const;

/**
 * Sortable columns whose value is `null` when there is nothing to measure yet.
 * These sort with `NULLS LAST`; see {@link AdminHostsService.orderFor}.
 */
const NULLABLE_SORTS = new Set<keyof typeof SORTABLE>(['rating', 'responseRate', 'completionRate']);

/** Statuses that satisfy `?discoverable=true`, asked of the status machine. */
const DISCOVERABLE_STATUSES = (['DRAFT', 'PUBLISHED', 'PAUSED'] as const).filter(isDiscoverable);
const BOOKABLE_STATUSES = (['DRAFT', 'PUBLISHED', 'PAUSED'] as const).filter(isAcceptingBookings);

const UPCOMING_LIMIT = 5;
const RECENT_REVIEWS_LIMIT = 5;
const TIMELINE_LIMIT = 200;
/** Per-source cap for the chatty domains; see {@link AdminHostsService.timelineFor}. */
const PER_SOURCE_LIMIT = 40;

/**
 * The operator's view of hosts.
 *
 * The same division of labour as host applications: this composes reads, and
 * delegates every write to `HostsService`'s `*AsAdmin` methods, which run the
 * identical `assertTransition → setStatus → emitProfileEvent` path the host's
 * own actions do. There is exactly one definition of a legal host lifecycle
 * move, and it is not in this file.
 *
 * Nothing returns a raw row: a list item joins the owning user and the host's
 * performance, and the detail composes profile, experiences, reviews, bookings,
 * revenue, conversations and a cross-domain timeline into one object, because an
 * operator deciding whether to pause somebody should not be assembling that
 * picture from six tabs.
 */
@Injectable()
export class AdminHostsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly hosts: HostsService,
  ) {}

  /* ---------------------------------- list --------------------------------- */

  async list(query: ListQuery, filters: HostFilters): Promise<PagedResult<HostListItem>> {
    const where = this.whereFor(query, filters);

    const [rows, [counted]] = await Promise.all([
      this.baseQuery()
        .where(where)
        .orderBy(...this.orderFor(query))
        .limit(query.pageSize)
        .offset(offsetOf(query)),
      this.db
        .select({ value: count() })
        .from(hostProfiles)
        .innerJoin(users, eq(users.id, hostProfiles.userId))
        .where(where),
    ]);

    const specialties = await this.specialtiesFor(rows.map((row) => row.profile.id));

    return {
      items: rows.map((row) => toListItem(row, specialties.get(row.profile.id) ?? [])),
      meta: toMeta(query, counted?.value ?? 0),
    };
  }

  /**
   * The same rows the list would return, as CSV.
   *
   * Identical predicate and ordering, so an export is exactly what the operator
   * is looking at — an export that quietly differs from the screen is worse than
   * no export.
   */
  async exportCsv(
    query: ListQuery,
    filters: HostFilters,
  ): Promise<{ filename: string; content: string }> {
    const rows = await this.baseQuery()
      .where(this.whereFor(query, filters))
      .orderBy(...this.orderFor(query))
      .limit(MAX_EXPORT_ROWS);

    const specialties = await this.specialtiesFor(rows.map((row) => row.profile.id));
    const items = rows.map((row) => toListItem(row, specialties.get(row.profile.id) ?? []));

    const columns: CsvColumn<HostListItem>[] = [
      { header: 'Reference', value: (row) => row.reference },
      { header: 'Host', value: (row) => row.displayName },
      { header: 'Headline', value: (row) => row.headline },
      { header: 'City', value: (row) => row.location.city },
      { header: 'Country', value: (row) => row.location.country },
      { header: 'Status', value: (row) => row.status },
      { header: 'Verification', value: (row) => row.owner.verification },
      { header: 'Owner', value: (row) => row.owner.name },
      { header: 'Email', value: (row) => row.owner.email },
      { header: 'Phone', value: (row) => row.owner.phone },
      { header: 'Specialties', value: (row) => row.specialties.join(' | ') },
      { header: 'Rating', value: (row) => row.statistics.averageRating ?? '' },
      { header: 'Reviews', value: (row) => row.statistics.totalReviews },
      { header: 'Completed bookings', value: (row) => row.statistics.completedBookings },
      // Minor units and the currency stay in separate columns: a spreadsheet can
      // divide a number, but it cannot un-format "₹1,250.00".
      { header: 'Revenue (minor units)', value: (row) => row.statistics.totalRevenue?.amount ?? 0 },
      { header: 'Currency', value: (row) => row.statistics.totalRevenue?.currency ?? '' },
      { header: 'Response rate %', value: (row) => row.statistics.responseRatePercentage ?? '' },
      {
        header: 'Completion rate %',
        value: (row) => row.statistics.completionRatePercentage ?? '',
      },
      { header: 'Joined', value: (row) => row.createdAt },
      { header: 'Updated', value: (row) => row.updatedAt },
    ];

    return { filename: csvFilename('hosts'), content: toCsv(items, columns) };
  }

  /* --------------------------------- detail -------------------------------- */

  async detail(id: string): Promise<HostDetail> {
    // Resolved through the domain so a missing host answers with the host
    // domain's own 404 code rather than a second opinion invented here.
    const profile = await this.hosts.requireProfile(id);

    const [
      row,
      specialties,
      completeness,
      bookingRows,
      reviewRows,
      experienceRows,
      conversationCounts,
      application,
      timeline,
    ] = await Promise.all([
      this.baseQuery().where(eq(hostProfiles.id, id)).limit(1),
      this.specialtiesFor([id]),
      this.hosts.completenessFor(profile),
      this.bookingsFor(id),
      this.reviewsFor(id),
      this.experiencesFor(id),
      this.conversationCountsFor(id),
      this.applicationFor(profile.userId),
      this.timelineFor(id, profile.userId),
    ]);

    const base = toListItem(row[0]!, specialties.get(id) ?? []);
    const reputation = computeReputation(reviewRows);
    const breakdown = computeBookingBreakdown(bookingRows);
    const completed = bookingRows.filter((booking) => booking.status === 'COMPLETED');
    const gross = computeGrossRevenue(bookingRows);
    const responsiveness = computeResponsiveness(bookingRows);

    return {
      ...base,
      // The list gets its numbers from SQL because it has to sort by them; here,
      // with the rows already loaded, they come from the shared functions that
      // define them — the same ones behind the host's own dashboard.
      statistics: {
        ...base.statistics,
        responseRatePercentage: responsiveness.responseRatePercentage,
        completionRatePercentage: computeCompletionRate(bookingRows),
        completedBookings: breakdown.completed,
        activeBookings: breakdown.active,
        totalRevenue: gross,
      },
      profile: {
        bio: profile.bio,
        cities: profile.cities ?? [],
        languages: profile.languages ?? [],
        galleryImages: profile.galleryImages ?? [],
        heroImageUrl: profile.heroImageUrl,
        yearsOfExperience: profile.yearsOfExperience,
        meetingPointNotes: profile.meetingPointNotes,
        socials: (profile.socials ?? null) as Record<string, unknown> | null,
        fromPrice:
          profile.fromPriceAmount !== null && profile.fromPriceCurrency !== null
            ? { amount: profile.fromPriceAmount, currency: profile.fromPriceCurrency }
            : null,
        trending: profile.trending,
        completeness: {
          percentage: completeness.percentage,
          complete: completeness.complete,
          missing: completeness.missing.map((item) => item.label),
        },
      },
      experiences: experienceRows,
      reviews: {
        averageRating: reputation.averageRating,
        totalReviews: reputation.totalReviews,
        recommendationPercentage: reputation.recommendationPercentage,
        categoryAverages: reputation.categoryAverages,
        recent: reviewRows
          .slice()
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, RECENT_REVIEWS_LIMIT)
          .map((review) => ({
            id: review.id,
            reference: review.reference,
            rating: review.overallRating,
            status: review.status,
            comment: review.reviewText,
            createdAt: toIso(review.createdAt)!,
          })),
      },
      bookings: {
        total: breakdown.total,
        pendingRequests: breakdown.pendingRequests,
        active: breakdown.active,
        completed: breakdown.completed,
        cancelled: breakdown.cancelled,
        upcoming: upcomingSessions(bookingRows),
      },
      revenue: {
        completedGross: gross,
        averageBookingValue:
          gross && completed.length > 0
            ? { amount: Math.round(gross.amount / completed.length), currency: gross.currency }
            : null,
      },
      responsiveness,
      conversations: conversationCounts,
      availability: null,
      application,
      timeline,
      availableActions: availableActions(profile.status),
    };
  }

  /* -------------------------------- actions -------------------------------- */

  /*
   * Every one of these is a one-line delegation, and that is the point. The
   * guards, the completeness re-check on publishing and the audit event all
   * belong to the host domain; duplicating any of them here would create a
   * second, quietly divergent answer to "may this host go live?".
   */

  pause(hostProfileId: string, adminId: string, reason?: string) {
    return this.hosts.pauseProfileAsAdmin(hostProfileId, adminId, reason);
  }

  resume(hostProfileId: string, adminId: string, reason?: string) {
    return this.hosts.resumeProfileAsAdmin(hostProfileId, adminId, reason);
  }

  unpublish(hostProfileId: string, adminId: string, reason?: string) {
    return this.hosts.unpublishProfileAsAdmin(hostProfileId, adminId, reason);
  }

  /**
   * DRAFT → PUBLISHED.
   *
   * The same domain call as `resume`, deliberately: both mean "make this profile
   * live", and the transition table already knows which starting states allow
   * it. They are separate route names because an operator republishing a draft
   * and one resuming a paused host are doing different things in their head, and
   * `availableActions` offers exactly one of them per status.
   */
  republish(hostProfileId: string, adminId: string, reason?: string) {
    return this.hosts.resumeProfileAsAdmin(hostProfileId, adminId, reason);
  }

  /* --------------------------------- bulk ---------------------------------- */

  /** Partial-success semantics live in {@link runBulk}, shared by every module. */
  runBulk(ids: string[], action: (id: string) => Promise<unknown>): Promise<BulkOutcome> {
    return runBulk(ids, action);
  }

  /* -------------------------------- internals ------------------------------- */

  /**
   * One shape for list, export and detail, so their columns cannot drift.
   *
   * The statistics are correlated subqueries rather than joins: a join to
   * bookings and reviews would multiply rows and need a GROUP BY over every
   * selected profile column, which is both slower and far easier to get subtly
   * wrong when a new column is added.
   */
  private baseQuery() {
    return this.db
      .select({
        profile: hostProfiles,
        owner: {
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          hostStatus: users.hostStatus,
          createdAt: users.createdAt,
        },
        stats: {
          averageRating: HOST_STAT_SQL.averageRating,
          totalReviews: HOST_STAT_SQL.totalReviews,
          completedBookings: HOST_STAT_SQL.completedBookings,
          activeBookings: HOST_STAT_SQL.activeBookings,
          totalRevenue: HOST_STAT_SQL.totalRevenue,
          revenueCurrency: HOST_STAT_SQL.revenueCurrency,
          responseRate: HOST_STAT_SQL.responseRate,
          completionRate: HOST_STAT_SQL.completionRate,
        },
      })
      .from(hostProfiles)
      .innerJoin(users, eq(users.id, hostProfiles.userId));
  }

  private whereFor(query: ListQuery, filters: HostFilters) {
    const clauses = [isNull(hostProfiles.deletedAt)];

    const search = searchAcross(
      [
        hostProfiles.displayName,
        hostProfiles.headline,
        hostProfiles.primaryCity,
        hostProfiles.country,
        users.fullName,
        users.email,
        users.phone,
      ],
      query.search,
    );
    if (search) {
      // An operator pasting a host id or a reference should find it, so the id
      // is matched as text alongside the profile's details.
      const needle = query.search?.trim();
      clauses.push(
        needle ? or(search, sql`${hostProfiles.id}::text ilike ${`%${needle}%`}`)! : search,
      );
    }

    if (filters.status?.length) {
      clauses.push(inArray(hostProfiles.status, filters.status as HostProfileRow['status'][]));
    }

    // "Discoverable" and "accepting bookings" are lifecycle questions, so the
    // status machine answers them; this filter never restates the rule.
    if (filters.discoverable !== undefined) {
      clauses.push(
        filters.discoverable
          ? inArray(hostProfiles.status, [...DISCOVERABLE_STATUSES])
          : notInArray(hostProfiles.status, [...DISCOVERABLE_STATUSES]),
      );
    }
    if (filters.acceptingBookings !== undefined) {
      clauses.push(
        filters.acceptingBookings
          ? inArray(hostProfiles.status, [...BOOKABLE_STATUSES])
          : notInArray(hostProfiles.status, [...BOOKABLE_STATUSES]),
      );
    }

    if (filters.verification) {
      // A host profile only exists after an approval, so `PENDING` here means
      // "the owning account is no longer an approved host" — suspended, or
      // reverted. That is precisely the bucket worth reviewing.
      clauses.push(
        filters.verification === 'APPROVED'
          ? eq(users.hostStatus, 'APPROVED')
          : sql`${users.hostStatus} <> 'APPROVED'`,
      );
    }

    if (filters.specialty) {
      clauses.push(sql`exists (
        select 1 from ${hostSpecialties}
          join ${categories} on ${categories.id} = ${hostSpecialties.categoryId}
         where ${hostSpecialties.hostProfileId} = ${hostProfiles.id}
           and ${categories.slug} = ${filters.specialty}
      )`);
    }

    if (filters.city) clauses.push(ilike(hostProfiles.primaryCity, `%${filters.city}%`));
    if (filters.country) clauses.push(ilike(hostProfiles.country, `%${filters.country}%`));

    // Hosts with no rating yet are excluded by a rating filter rather than
    // treated as zero: "rated 4+" and "not yet rated" are different questions.
    if (filters.ratingMin !== undefined) {
      clauses.push(sql`${HOST_STAT_SQL.averageRating} >= ${filters.ratingMin}`);
    }
    if (filters.ratingMax !== undefined) {
      clauses.push(sql`${HOST_STAT_SQL.averageRating} <= ${filters.ratingMax}`);
    }
    if (filters.responseRateMin !== undefined) {
      clauses.push(sql`${HOST_STAT_SQL.responseRate} >= ${filters.responseRateMin}`);
    }
    if (filters.responseRateMax !== undefined) {
      clauses.push(sql`${HOST_STAT_SQL.responseRate} <= ${filters.responseRateMax}`);
    }

    const createdFrom = toEpoch(filters.createdFrom);
    if (createdFrom !== null) clauses.push(gte(hostProfiles.createdAt, createdFrom));
    const createdTo = toEpoch(filters.createdTo, true);
    if (createdTo !== null) clauses.push(lte(hostProfiles.createdAt, createdTo));

    return and(...clauses);
  }

  /**
   * Resolves `sortBy`/`sortDir`, and answers the two questions Postgres gets
   * wrong by default for this data.
   *
   * *Where do the unknowns go?* A host with no reviews has a `null` rating, and
   * Postgres sorts nulls first on `DESC` — so "highest rated first" opened with
   * every host who has never been rated. `NULLS LAST` puts the unknowns at the
   * end in both directions: an operator sorting by a metric is looking for the
   * extremes of that metric, and "no data" is neither.
   *
   * *What breaks ties?* Most hosts share a value on these columns (0 bookings,
   * no rating), and an unstable order means page 2 can repeat a row from page 1
   * and skip another entirely. The id is appended as a final tiebreaker so the
   * sequence is total and paging is honest.
   */
  private orderFor(query: ListQuery) {
    const key = query.sortBy as keyof typeof SORTABLE | undefined;
    const column = key ? SORTABLE[key] : undefined;
    if (!column) {
      // Most recently touched first: the hosts something just happened to.
      return [desc(hostProfiles.updatedAt), desc(hostProfiles.id)];
    }

    const direction = query.sortDir === 'asc' ? sql`asc` : sql`desc`;
    const primary = NULLABLE_SORTS.has(key!)
      ? sql`${column} ${direction} nulls last`
      : sql`${column} ${direction}`;

    return [primary, desc(hostProfiles.id)];
  }

  /** Specialty slugs per host, resolved through the shared category taxonomy. */
  private async specialtiesFor(hostIds: string[]): Promise<Map<string, string[]>> {
    const result = new Map<string, string[]>();
    if (hostIds.length === 0) return result;

    const rows = await this.db
      .select({ hostProfileId: hostSpecialties.hostProfileId, name: categories.name })
      .from(hostSpecialties)
      .innerJoin(categories, eq(categories.id, hostSpecialties.categoryId))
      .where(inArray(hostSpecialties.hostProfileId, hostIds))
      .orderBy(asc(categories.sortOrder));

    for (const row of rows) {
      const list = result.get(row.hostProfileId) ?? [];
      list.push(row.name);
      result.set(row.hostProfileId, list);
    }
    return result;
  }

  private bookingsFor(hostProfileId: string): Promise<BookingRow[]> {
    return this.db
      .select()
      .from(bookings)
      .where(and(eq(bookings.hostId, hostProfileId), isNull(bookings.deletedAt)));
  }

  private reviewsFor(hostProfileId: string) {
    // Every review, not only VISIBLE: an operator investigating a host needs to
    // see what was hidden. `computeReputation` still counts only the visible
    // ones, so the score shown is the score travellers see.
    return this.db.select().from(reviews).where(eq(reviews.hostId, hostProfileId));
  }

  private async experiencesFor(hostProfileId: string): Promise<HostExperienceSummary[]> {
    const rows = await this.db
      .select()
      .from(experiences)
      .where(and(eq(experiences.hostId, hostProfileId), isNull(experiences.deletedAt)))
      .orderBy(asc(experiences.sortOrder), desc(experiences.createdAt));

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      status: row.status,
      city: row.city,
      price: { amount: row.priceAmount, currency: row.priceCurrency },
      durationMinutes: row.durationMinutes,
      createdAt: toIso(row.createdAt)!,
    }));
  }

  private async conversationCountsFor(
    hostProfileId: string,
  ): Promise<{ total: number; active: number }> {
    const [row] = await this.db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where ${conversations.status} = 'ACTIVE')::int`,
      })
      .from(conversations)
      .where(eq(conversations.hostProfileId, hostProfileId));
    return { total: row?.total ?? 0, active: row?.active ?? 0 };
  }

  /** The application this host came from — the answer to "how did they get here?". */
  private async applicationFor(userId: string): Promise<HostDetail['application']> {
    const [row] = await this.db
      .select({
        id: hostApplications.id,
        status: hostApplications.status,
        reviewedAt: hostApplications.reviewedAt,
      })
      .from(hostApplications)
      .where(and(eq(hostApplications.userId, userId), isNull(hostApplications.deletedAt)))
      .orderBy(desc(hostApplications.createdAt))
      .limit(1);

    return row
      ? {
          id: row.id,
          reference: referenceFrom('APP', row.id),
          status: row.status,
          decidedAt: toIso(row.reviewedAt),
        }
      : null;
  }

  /**
   * Everything that has ever happened to this host, in one ordered list.
   *
   * Six `*_events` tables already record these transitions; this reads them and
   * normalises the shapes. Nothing is synthesised — an entry exists here only
   * because a domain wrote it when the thing actually happened.
   *
   * Unioned in SQL rather than in six round trips so the ordering happens once,
   * across the whole set, rather than per source.
   *
   * The high-volume sources are capped individually before the union. A single
   * global limit looked correct and was not: a host with 92 bookings generated
   * enough booking, payment and conversation events to fill the whole page, and
   * the profile and application events — the lifecycle history this screen
   * exists to show — fell off the end entirely. Lifecycle events are inherently
   * few, so they are taken in full; the chatty sources contribute their most
   * recent slice.
   */
  private async timelineFor(hostProfileId: string, userId: string): Promise<HostTimelineEntry[]> {
    const rows = await this.db.execute<{
      id: string;
      created_at: string | number;
      source: HostTimelineEntry['source'];
      type: string;
      actor_type: string;
      actor_id: string | null;
      from_status: string | null;
      to_status: string | null;
      message: string | null;
      reference: string | null;
    }>(sql`
      select e.id, e.created_at, 'PROFILE' as source, e.type, e.actor_type, e.actor_id,
             e.from_status, e.to_status, e.message, null::text as reference
        from host_profile_events e
       where e.host_profile_id = ${hostProfileId}

      union all
      select e.id, e.created_at, 'APPLICATION', e.type, e.actor_type, e.actor_id,
             e.from_status, e.to_status, e.message, null::text
        from host_application_events e
        join host_applications a on a.id = e.application_id
       where a.user_id = ${userId}

      union all
      (select e.id, e.created_at, 'BOOKING', e.type, e.actor_type, e.actor_id,
              e.from_status, e.to_status, e.message, b.reference
         from booking_events e
         join bookings b on b.id = e.booking_id
        where b.host_id = ${hostProfileId}
        order by e.created_at desc limit ${PER_SOURCE_LIMIT})

      union all
      (select e.id, e.created_at, 'PAYMENT', e.type, e.actor_type, e.actor_id,
              e.from_status, e.to_status, e.message, p.payment_reference
         from payment_events e
         join payments p on p.id = e.payment_id
         join bookings b on b.id = p.booking_id
        where b.host_id = ${hostProfileId}
        order by e.created_at desc limit ${PER_SOURCE_LIMIT})

      union all
      (select e.id, e.created_at, 'REVIEW', e.type, e.actor_type, e.actor_id,
              null::text, null::text, e.message, r.review_reference
         from review_events e
         join reviews r on r.id = e.review_id
        where r.host_id = ${hostProfileId}
        order by e.created_at desc limit ${PER_SOURCE_LIMIT})

      union all
      (select e.id, e.created_at, 'CONVERSATION', e.type, e.actor_type, e.actor_id,
              null::text, null::text, e.message, c.conversation_reference
         from conversation_events e
         join conversations c on c.id = e.conversation_id
        where c.host_profile_id = ${hostProfileId}
        order by e.created_at desc limit ${PER_SOURCE_LIMIT})

      order by created_at desc
      limit ${TIMELINE_LIMIT}
    `);

    return [...rows].map((row) => ({
      id: row.id,
      at: new Date(Number(row.created_at)).toISOString(),
      source: row.source,
      type: row.type,
      actorType: row.actor_type,
      actorId: row.actor_id,
      fromStatus: row.from_status,
      toStatus: row.to_status,
      message: row.message,
      reference: row.reference,
    }));
  }
}

/* --------------------------------- mapping -------------------------------- */

interface JoinedHostRow {
  profile: HostProfileRow;
  owner: {
    id: string;
    fullName: string | null;
    email: string | null;
    phone: string | null;
    hostStatus: string;
    createdAt: number;
  };
  stats: {
    averageRating: number | null;
    totalReviews: number;
    completedBookings: number;
    activeBookings: number;
    totalRevenue: number | string;
    revenueCurrency: string | null;
    responseRate: number | null;
    completionRate: number | null;
  };
}

function toListItem(row: JoinedHostRow, specialties: string[]): HostListItem {
  const profile = row.profile;
  // `sum(...)::bigint` comes back as a string from node-postgres, which is
  // correct for bigints and wrong for a JSON number field. Money here is minor
  // units and safely within Number range.
  const revenue = Number(row.stats.totalRevenue ?? 0);

  return {
    id: profile.id,
    reference: referenceFrom('HST', profile.id),
    displayName: profile.displayName,
    headline: profile.headline,
    avatarUrl: profile.avatarUrl,
    status: profile.status,
    discoverable: isDiscoverable(profile.status),
    acceptingBookings: isAcceptingBookings(profile.status),
    location: { city: profile.primaryCity, country: profile.country },
    owner: {
      userId: row.owner.id,
      name: row.owner.fullName,
      email: row.owner.email,
      phone: row.owner.phone,
      hostStatus: row.owner.hostStatus,
      verification: row.owner.hostStatus === 'APPROVED' ? 'APPROVED' : 'PENDING',
      joinedAt: toIso(row.owner.createdAt)!,
    },
    specialties,
    statistics: {
      averageRating: row.stats.averageRating === null ? null : Number(row.stats.averageRating),
      totalReviews: row.stats.totalReviews,
      completedBookings: row.stats.completedBookings,
      activeBookings: row.stats.activeBookings,
      totalRevenue:
        revenue > 0 && row.stats.revenueCurrency
          ? { amount: revenue, currency: row.stats.revenueCurrency }
          : null,
      responseRatePercentage: row.stats.responseRate,
      completionRatePercentage: row.stats.completionRate,
    },
    createdAt: toIso(profile.createdAt)!,
    updatedAt: toIso(profile.updatedAt)!,
  };
}

/**
 * The next sessions this host actually has to show up for.
 *
 * Filtered by the shared "still going to happen" status set, not merely by not
 * having ended: a rejected or cancelled booking has a future start time and is
 * emphatically not an upcoming session. The first version of this checked only
 * the end date and listed a rejected booking under "Upcoming", which is exactly
 * the drift `host-statistics` exists to prevent — the host's own dashboard has
 * always used this set.
 */
function upcomingSessions(rows: BookingRow[]): HostBookingsSummary['upcoming'] {
  const now = new Date();
  return rows
    .filter((row) => ACTIVE_BOOKING_STATUSES.includes(row.status) && row.endsAt >= now)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .slice(0, UPCOMING_LIMIT)
    .map((row) => ({
      id: row.id,
      reference: row.reference,
      status: row.status,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      groupSize: row.groupSize,
    }));
}

/**
 * What the operator may do next.
 *
 * Read straight off the host domain's transition table, so the UI never offers a
 * button the API is going to refuse. The API remains the authority — the publish
 * path still re-checks completeness and can refuse a `RESUME` this offered — but
 * an operator should not have to click to discover a move was never legal.
 */
function availableActions(status: HostProfileRow['status']): HostAction[] {
  const actions: HostAction[] = [];
  for (const next of nextStates(status)) {
    if (next === 'PAUSED') actions.push('PAUSE');
    // Same destination, different meaning: coming back from a break, versus
    // putting a draft live for the first time.
    if (next === 'PUBLISHED') actions.push(status === 'PAUSED' ? 'RESUME' : 'REPUBLISH');
    if (next === 'DRAFT') actions.push('UNPUBLISH');
  }
  return actions;
}
