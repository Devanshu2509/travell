import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type SQL, and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import type { CategoryResponse } from '../experiences/experience-response';
import { ExperiencesService } from '../experiences/experiences.service';
import { type HostProfileRow, hostProfiles } from './host-profile.schema';
import {
  type HostDiscoverResponse,
  type HostHomeFeedResponse,
  type HostProfileResponse,
  type HostSummaryResponse,
  toHostProfileResponse,
  toHostSummaryResponse,
} from './host-response';
import { hostSpecialties } from './host-specialty.schema';
import type { ApplicationFormData } from './host-profile.prefill';
import { profileFromApplication, specialtySlugsFromApplication } from './host-profile.prefill';

const TRENDING_LIMIT = 8;
const RECENTLY_JOINED_LIMIT = 8;
const RECOMMENDED_LIMIT = 10;
const NEARBY_LIMIT = 8;

/** Category lookup by id plus a stable sort index (both derived from one read). */
interface CategoryIndex {
  byId: Map<string, CategoryResponse>;
  order: Map<string, number>;
}

/**
 * The Hosts domain — the marketplace's primary entity. Serves the host-first
 * Home feed, Discover list and Host Profile, and owns host_profiles +
 * host_specialties. Only `PUBLISHED` profiles are ever exposed to travellers.
 * Category (specialty) reads are delegated to the Experiences domain so this
 * service resolves specialties via the join table without reaching into the
 * categories table directly.
 */
@Injectable()
export class HostsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly experiencesService: ExperiencesService,
  ) {}

  /** Host-first Home feed: specialty chips + curated host rails. */
  async getHomeFeed(): Promise<HostHomeFeedResponse> {
    const [specialties, trendingHosts, recentlyJoinedHosts, recommendedHosts, nearbyHosts] =
      await Promise.all([
        this.experiencesService.listCategories(),
        this.queryPublished(
          desc(hostProfiles.createdAt),
          TRENDING_LIMIT,
          eq(hostProfiles.trending, true),
        ),
        this.queryPublished(desc(hostProfiles.createdAt), RECENTLY_JOINED_LIMIT),
        this.queryPublished(desc(hostProfiles.createdAt), RECOMMENDED_LIMIT),
        this.queryPublished(asc(hostProfiles.displayName), NEARBY_LIMIT),
      ]);

    return { specialties, trendingHosts, recentlyJoinedHosts, recommendedHosts, nearbyHosts };
  }

  /** Discover: all specialties + every published host, newest first. */
  async getDiscover(): Promise<HostDiscoverResponse> {
    const [specialties, hosts] = await Promise.all([
      this.experiencesService.listCategories(),
      this.queryPublished(desc(hostProfiles.createdAt)),
    ]);
    return { specialties, hosts };
  }

  /** Full public profile for one published host, including example experiences. */
  async getHostById(id: string): Promise<HostProfileResponse> {
    const [row] = await this.db
      .select()
      .from(hostProfiles)
      .where(
        and(
          eq(hostProfiles.id, id),
          eq(hostProfiles.status, 'PUBLISHED'),
          isNull(hostProfiles.deletedAt),
        ),
      )
      .limit(1);

    if (!row) {
      throw new NotFoundException({ code: 'HOST_NOT_FOUND', message: 'Host not found.' });
    }

    const index = await this.loadCategoryIndex();
    const [specialtiesByHost, exampleExperiences] = await Promise.all([
      this.specialtiesByHost([row.id], index),
      this.experiencesService.listExamplesByHost(row.id),
    ]);
    return toHostProfileResponse(row, specialtiesByHost.get(row.id) ?? [], exampleExperiences);
  }

  /**
   * Prefill a DRAFT host profile from an approved application — exactly once.
   * Idempotent: if a profile already exists for the user it is left untouched,
   * so the host's own edits are never overwritten. The profile stays `DRAFT`
   * (not discoverable) until a future publish step flips it to `PUBLISHED`.
   */
  async ensureProfileFromApplication(userId: string, formData: ApplicationFormData): Promise<void> {
    const [existing] = await this.db
      .select({ id: hostProfiles.id })
      .from(hostProfiles)
      .where(eq(hostProfiles.userId, userId))
      .limit(1);
    if (existing) {
      return;
    }

    const [profile] = await this.db
      .insert(hostProfiles)
      .values(profileFromApplication(userId, formData))
      .returning();

    // Materialise the applicant's chosen specialties into the join table.
    const slugs = specialtySlugsFromApplication(formData);
    if (slugs.length > 0) {
      const categories = await this.experiencesService.listCategories();
      const idBySlug = new Map(categories.map((category) => [category.slug, category.id]));
      const links = slugs
        .map((slug) => idBySlug.get(slug))
        .filter((id): id is string => id !== undefined)
        .map((categoryId) => ({ hostProfileId: profile!.id, categoryId }));
      if (links.length > 0) {
        await this.db.insert(hostSpecialties).values(links);
      }
    }
  }

  private async queryPublished(
    orderBy: SQL,
    limit?: number,
    extra?: SQL,
  ): Promise<HostSummaryResponse[]> {
    const query = this.db
      .select()
      .from(hostProfiles)
      .where(and(eq(hostProfiles.status, 'PUBLISHED'), isNull(hostProfiles.deletedAt), extra))
      .orderBy(orderBy);

    const rows = await (limit !== undefined ? query.limit(limit) : query);
    return this.toSummaries(rows);
  }

  private async toSummaries(rows: HostProfileRow[]): Promise<HostSummaryResponse[]> {
    const index = await this.loadCategoryIndex();
    const specialtiesByHost = await this.specialtiesByHost(
      rows.map((row) => row.id),
      index,
    );
    return rows.map((row) => toHostSummaryResponse(row, specialtiesByHost.get(row.id) ?? []));
  }

  /** Resolve each host's specialties (via the join table) to ordered categories. */
  private async specialtiesByHost(
    hostIds: string[],
    index: CategoryIndex,
  ): Promise<Map<string, CategoryResponse[]>> {
    const result = new Map<string, CategoryResponse[]>();
    if (hostIds.length === 0) {
      return result;
    }

    const links = await this.db
      .select()
      .from(hostSpecialties)
      .where(inArray(hostSpecialties.hostProfileId, hostIds));

    for (const link of links) {
      const category = index.byId.get(link.categoryId);
      if (!category) continue;
      const list = result.get(link.hostProfileId) ?? [];
      list.push(category);
      result.set(link.hostProfileId, list);
    }

    // Stable output: order each host's specialties by the category's sort order.
    for (const list of result.values()) {
      list.sort((a, b) => (index.order.get(a.id) ?? 0) - (index.order.get(b.id) ?? 0));
    }
    return result;
  }

  private async loadCategoryIndex(): Promise<CategoryIndex> {
    const categories = await this.experiencesService.listCategories();
    return {
      byId: new Map(categories.map((category) => [category.id, category])),
      order: new Map(categories.map((category, i) => [category.id, i])),
    };
  }
}
