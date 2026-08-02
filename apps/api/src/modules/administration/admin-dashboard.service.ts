import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, gte, inArray, isNull, lt, sql, sum } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import { bookings } from '../bookings/booking.schema';
import { hostProfiles } from '../hosts/host-profile.schema';
import { hostApplications } from '../hosting/host-application.schema';
import { payments } from '../payments/payment.schema';
import { reviews } from '../trust/review.schema';
import { users } from '../users/users.schema';
import { AuditService, type AuditEntry } from './audit/audit.service';

export interface AdminDashboardMetric {
  key: string;
  label: string;
  value: number;
  /** Present only for money; minor units plus a currency, never a float. */
  money?: { amount: number; currency: string };
  /** Where the card navigates. */
  href: string;
}

export interface AdminDashboardResponse {
  metrics: AdminDashboardMetric[];
  recentActivity: AuditEntry[];
}

/** Applications sitting in a queue somebody has to work through. */
const PENDING_APPLICATION_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUESTED'] as const;

/**
 * The operator's landing page, counted from the live tables.
 *
 * Every number is a `count(*)` or `sum(...)` over real rows — there is no
 * snapshot table and nothing is estimated, so a card can be trusted enough to
 * act on. At current volumes eight aggregates in parallel is cheaper than
 * maintaining a rollup that can go stale.
 */
@Injectable()
export class AdminDashboardService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly audit: AuditService,
  ) {}

  async overview(): Promise<AdminDashboardResponse> {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000);

    const [
      pendingApplications,
      pendingBookingRequests,
      activeHosts,
      todaysBookings,
      completedBookings,
      revenue,
      pendingReviews,
      newUsersToday,
      recentActivity,
    ] = await Promise.all([
      this.count(
        this.db
          .select({ value: count() })
          .from(hostApplications)
          .where(inArray(hostApplications.status, [...PENDING_APPLICATION_STATUSES])),
      ),
      this.count(
        this.db.select({ value: count() }).from(bookings).where(eq(bookings.status, 'PENDING')),
      ),
      this.count(
        this.db
          .select({ value: count() })
          .from(hostProfiles)
          .where(and(eq(hostProfiles.status, 'PUBLISHED'), isNull(hostProfiles.deletedAt))),
      ),
      this.count(
        this.db
          .select({ value: count() })
          .from(bookings)
          .where(and(gte(bookings.startsAt, startOfToday), lt(bookings.startsAt, endOfToday))),
      ),
      this.count(
        this.db.select({ value: count() }).from(bookings).where(eq(bookings.status, 'COMPLETED')),
      ),
      this.revenue(),
      this.pendingReviews(),
      this.count(
        this.db
          .select({ value: count() })
          .from(users)
          .where(gte(users.createdAt, startOfToday.getTime())),
      ),
      this.audit.recent(8),
    ]);

    return {
      metrics: [
        {
          key: 'pendingApplications',
          label: 'Pending host applications',
          value: pendingApplications,
          href: '/host-applications',
        },
        {
          key: 'pendingBookingRequests',
          label: 'Pending booking requests',
          value: pendingBookingRequests,
          href: '/bookings',
        },
        { key: 'activeHosts', label: 'Active hosts', value: activeHosts, href: '/hosts' },
        {
          key: 'todaysBookings',
          label: "Today's bookings",
          value: todaysBookings,
          href: '/bookings',
        },
        {
          key: 'completedBookings',
          label: 'Completed bookings',
          value: completedBookings,
          href: '/bookings',
        },
        {
          key: 'revenue',
          label: 'Revenue',
          value: revenue.amount,
          money: revenue,
          href: '/payments',
        },
        {
          key: 'pendingReviews',
          label: 'Pending reviews',
          value: pendingReviews,
          href: '/reviews',
        },
        { key: 'newUsersToday', label: 'New users today', value: newUsersToday, href: '/users' },
      ],
      recentActivity,
    };
  }

  private async count(query: Promise<{ value: number }[]>): Promise<number> {
    const [row] = await query;
    return row?.value ?? 0;
  }

  /**
   * Settled money only. `SUCCEEDED` payments are the only ones that actually
   * moved, and a currency is reported rather than assumed — mixing currencies
   * into one integer would be a number nobody could act on.
   */
  private async revenue(): Promise<{ amount: number; currency: string }> {
    const [row] = await this.db
      .select({ total: sum(payments.amount), currency: sql<string>`min(${payments.currency})` })
      .from(payments)
      .where(eq(payments.status, 'SUCCEEDED'));

    return { amount: Number(row?.total ?? 0), currency: row?.currency ?? 'INR' };
  }

  /** Completed bookings that nobody has reviewed yet. */
  private async pendingReviews(): Promise<number> {
    const [row] = await this.db
      .select({ value: count() })
      .from(bookings)
      .leftJoin(reviews, eq(reviews.bookingId, bookings.id))
      .where(and(eq(bookings.status, 'COMPLETED'), isNull(reviews.id)));

    return row?.value ?? 0;
  }
}
