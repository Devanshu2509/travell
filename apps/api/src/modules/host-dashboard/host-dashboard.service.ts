import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import { type BookingRow, bookings } from '../bookings/booking.schema';
import { conversations } from '../conversations/conversation.schema';
import { HostExperiencesService } from '../experiences/host-experiences.service';
import type { ProfileCompleteness } from '../hosts/host-profile-completeness';
import { HostsService } from '../hosts/hosts.service';
import { computeReputation } from '../trust/review-rules';
import { reviews } from '../trust/review.schema';

/** Booking states that mean "this trip is still going to happen". */
const ACTIVE_STATUSES: BookingRow['status'][] = [
  'ACCEPTED',
  'PAYMENT_PROCESSING',
  'CONFIRMED',
  'CHECK_IN_PENDING',
  'IN_PROGRESS',
  'CHECK_OUT_PENDING',
];

const CANCELLED_STATUSES: BookingRow['status'][] = [
  'CANCELLED',
  'REJECTED',
  'EXPIRED',
  'WITHDRAWN',
  'PAYMENT_EXPIRED',
  'NO_SHOW',
];

export interface DashboardBookingCounts {
  pendingRequests: number;
  today: number;
  upcoming: number;
  completed: number;
  cancelled: number;
}

export interface DashboardResponsiveness {
  /** Share of decided requests out of everything that reached a decision point. */
  responseRatePercentage: number | null;
  /** Mean time from request to decision, in minutes. */
  averageResponseMinutes: number | null;
}

export interface HostDashboardResponse {
  profile: {
    id: string;
    displayName: string;
    status: string;
    isDiscoverable: boolean;
    acceptingBookings: boolean;
    completeness: ProfileCompleteness;
  };
  bookings: DashboardBookingCounts;
  /** The next few sessions the host needs to show up for. */
  upcomingSessions: {
    id: string;
    reference: string;
    status: string;
    startsAt: string;
    endsAt: string;
    travellerName: string | null;
    groupSize: number;
  }[];
  reviews: {
    averageRating: number | null;
    totalReviews: number;
    recommendationPercentage: number | null;
    /** Completed bookings with no review yet — the host's outstanding goodwill. */
    awaitingReview: number;
  };
  conversations: {
    active: number;
    total: number;
  };
  responsiveness: DashboardResponsiveness;
  earnings: {
    /** Gross value of completed bookings. Not a payout — payouts are not built. */
    completedGross: { amount: number; currency: string } | null;
  };
  experiences: {
    total: number;
  };
}

/**
 * The host's operating picture.
 *
 * A read-only composition over domains that already own their data — nothing
 * here writes, and no domain learns that a dashboard exists. It sits at the top
 * of the dependency graph, which is why it can import Bookings, Trust,
 * Conversations, Hosts and Experiences without creating a cycle.
 *
 * Every number is derived from real records rather than stored counters, so the
 * dashboard cannot drift from the truth it is describing.
 */
@Injectable()
export class HostDashboardService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly hostsService: HostsService,
    private readonly hostExperiencesService: HostExperiencesService,
  ) {}

  async getDashboard(userId: string): Promise<HostDashboardResponse> {
    const profile = await this.hostsService.requireApprovedHostProfile(userId);

    const [completeness, bookingRows, reviewRows, conversationCounts, experienceCount] =
      await Promise.all([
        this.hostsService.completenessFor(profile),
        this.bookingsForHost(profile.id),
        this.reviewsForHost(profile.id),
        this.conversationCounts(profile.id),
        this.hostExperiencesService.countForHost(profile.id),
      ]);

    const reputation = computeReputation(reviewRows);
    const completed = bookingRows.filter((row) => row.status === 'COMPLETED');
    const reviewedBookingIds = new Set(reviewRows.map((review) => review.bookingId));

    return {
      profile: {
        id: profile.id,
        displayName: profile.displayName,
        status: profile.status,
        isDiscoverable: profile.status === 'PUBLISHED',
        acceptingBookings: profile.status === 'PUBLISHED',
        completeness,
      },
      bookings: this.countBookings(bookingRows),
      upcomingSessions: this.upcomingSessions(bookingRows),
      reviews: {
        averageRating: reputation.averageRating,
        totalReviews: reputation.totalReviews,
        recommendationPercentage: reputation.recommendationPercentage,
        awaitingReview: completed.filter((row) => !reviewedBookingIds.has(row.id)).length,
      },
      conversations: conversationCounts,
      responsiveness: this.responsiveness(bookingRows),
      earnings: { completedGross: this.grossValue(completed) },
      experiences: { total: experienceCount },
    };
  }

  // ---------------- internals ----------------

  private async bookingsForHost(hostProfileId: string): Promise<BookingRow[]> {
    return this.db
      .select()
      .from(bookings)
      .where(and(eq(bookings.hostId, hostProfileId), isNull(bookings.deletedAt)));
  }

  private async reviewsForHost(hostProfileId: string) {
    return this.db
      .select()
      .from(reviews)
      .where(and(eq(reviews.hostId, hostProfileId), eq(reviews.status, 'VISIBLE')));
  }

  private async conversationCounts(hostProfileId: string): Promise<{
    active: number;
    total: number;
  }> {
    const [row] = await this.db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where ${conversations.status} = 'ACTIVE')::int`,
      })
      .from(conversations)
      .where(eq(conversations.hostProfileId, hostProfileId));
    return { active: row?.active ?? 0, total: row?.total ?? 0 };
  }

  private countBookings(rows: BookingRow[]): DashboardBookingCounts {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    return {
      pendingRequests: rows.filter((row) => row.status === 'PENDING').length,
      today: rows.filter(
        (row) =>
          ACTIVE_STATUSES.includes(row.status) &&
          row.startsAt >= startOfDay &&
          row.startsAt < endOfDay,
      ).length,
      upcoming: rows.filter(
        (row) => ACTIVE_STATUSES.includes(row.status) && row.startsAt >= endOfDay,
      ).length,
      completed: rows.filter((row) => row.status === 'COMPLETED').length,
      cancelled: rows.filter((row) => CANCELLED_STATUSES.includes(row.status)).length,
    };
  }

  private upcomingSessions(rows: BookingRow[]): HostDashboardResponse['upcomingSessions'] {
    const now = new Date();
    return rows
      .filter((row) => ACTIVE_STATUSES.includes(row.status) && row.endsAt >= now)
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
      .slice(0, 5)
      .map((row) => ({
        id: row.id,
        reference: row.reference,
        status: row.status,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        // The traveller's name is resolved by the bookings list; the dashboard
        // only needs enough to render a line, so it stays null here.
        travellerName: null,
        groupSize: row.groupSize,
      }));
  }

  /**
   * Responsiveness measured from real decisions rather than a stored counter.
   *
   * The denominator is every request that reached a decision point — answered or
   * left to expire — because ignoring a request is exactly what a response rate
   * is meant to capture.
   */
  private responsiveness(rows: BookingRow[]): DashboardResponsiveness {
    const answered = rows.filter((row) => row.acceptedAt !== null || row.rejectedAt !== null);
    const expired = rows.filter((row) => row.status === 'EXPIRED');
    const decidable = answered.length + expired.length;

    if (decidable === 0) {
      return { responseRatePercentage: null, averageResponseMinutes: null };
    }

    const totalMinutes = answered.reduce((sum, row) => {
      const decidedAt = row.acceptedAt ?? row.rejectedAt!;
      return sum + Math.max(0, (decidedAt - row.createdAt) / 60_000);
    }, 0);

    return {
      responseRatePercentage: Math.round((answered.length / decidable) * 100),
      averageResponseMinutes:
        answered.length === 0 ? null : Math.round(totalMinutes / answered.length),
    };
  }

  /** Gross booking value of completed trips. Payouts and fees are not modelled. */
  private grossValue(completed: BookingRow[]): { amount: number; currency: string } | null {
    const priced = completed.filter(
      (row) => row.quotedAmount !== null && row.quotedCurrency !== null,
    );
    if (priced.length === 0) {
      return null;
    }
    return {
      amount: priced.reduce((sum, row) => sum + (row.quotedAmount ?? 0), 0),
      currency: priced[0]!.quotedCurrency!,
    };
  }
}
