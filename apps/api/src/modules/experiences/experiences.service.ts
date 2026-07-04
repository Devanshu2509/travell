import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type SQL, and, asc, desc, eq } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import {
  type ExperienceDetailResponse,
  type ExperienceResponse,
  type HomeFeedResponse,
  toCategoryResponse,
  toExperienceDetailResponse,
  toExperienceResponse,
} from './experience-response';
import { categories, experiences } from './experiences.schema';

const FEATURED_LIMIT = 8;
const RECOMMENDED_LIMIT = 10;
const NEARBY_LIMIT = 8;

/**
 * Reads for the Experience domain. Talks to Drizzle directly (no repository /
 * CQRS). Only exposes what the Home feed needs for this slice.
 */
@Injectable()
export class ExperiencesService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /**
   * The Home feed. `featured` uses the curated flag; `recommended` is simply the
   * most recent published experiences (no ranking algorithm); `nearby` returns
   * published experiences too — real geo filtering is deferred to a later slice.
   */
  async getHomeFeed(): Promise<HomeFeedResponse> {
    const [featuredCategories, featuredExperiences, recommendedExperiences, nearbyExperiences] =
      await Promise.all([
        this.listCategories(),
        this.queryPublished(
          desc(experiences.createdAt),
          FEATURED_LIMIT,
          eq(experiences.featured, true),
        ),
        this.queryPublished(desc(experiences.createdAt), RECOMMENDED_LIMIT),
        this.queryPublished(asc(experiences.title), NEARBY_LIMIT),
      ]);

    return { featuredCategories, featuredExperiences, recommendedExperiences, nearbyExperiences };
  }

  /** Full detail for one published experience (drives the Experience Details screen). */
  async getExperienceById(id: string): Promise<ExperienceDetailResponse> {
    const [row] = await this.db
      .select()
      .from(experiences)
      .innerJoin(categories, eq(experiences.categoryId, categories.id))
      .where(and(eq(experiences.id, id), eq(experiences.status, 'PUBLISHED')))
      .limit(1);

    if (!row) {
      throw new NotFoundException({
        code: 'EXPERIENCE_NOT_FOUND',
        message: 'Experience not found.',
      });
    }

    return toExperienceDetailResponse(row.experiences, row.categories);
  }

  private async listCategories() {
    const rows = await this.db.select().from(categories).orderBy(asc(categories.sortOrder));
    return rows.map(toCategoryResponse);
  }

  private async queryPublished(
    orderBy: SQL,
    limit: number,
    extra?: SQL,
  ): Promise<ExperienceResponse[]> {
    const rows = await this.db
      .select()
      .from(experiences)
      .innerJoin(categories, eq(experiences.categoryId, categories.id))
      .where(and(eq(experiences.status, 'PUBLISHED'), extra))
      .orderBy(orderBy)
      .limit(limit);

    return rows.map((row) => toExperienceResponse(row.experiences, row.categories));
  }
}
