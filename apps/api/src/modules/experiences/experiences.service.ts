import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import {
  type CategoryResponse,
  type ExperienceDetailResponse,
  type ExperienceResponse,
  toCategoryResponse,
  toExperienceDetailResponse,
  toExperienceResponse,
} from './experience-response';
import { categories, experiences } from './experiences.schema';

/**
 * Reads for the Experience domain. Talks to Drizzle directly (no repository /
 * CQRS). Experiences are a host's example activities (portfolio items), so this
 * service serves single-experience detail and per-host example lists; the
 * host-first Home/Discover feeds live in the Hosts domain, which composes these
 * reads via `listCategories` / `listExamplesByHost`.
 */
@Injectable()
export class ExperiencesService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** All categories (specialties), stable curated order. Shared with the Hosts feed. */
  async listCategories(): Promise<CategoryResponse[]> {
    const rows = await this.db.select().from(categories).orderBy(asc(categories.sortOrder));
    return rows.map(toCategoryResponse);
  }

  /** A host's published example experiences, newest first (portfolio order). */
  async listExamplesByHost(hostId: string): Promise<ExperienceResponse[]> {
    const rows = await this.db
      .select()
      .from(experiences)
      .innerJoin(categories, eq(experiences.categoryId, categories.id))
      .where(
        and(
          eq(experiences.hostId, hostId),
          eq(experiences.status, 'PUBLISHED'),
          isNull(experiences.deletedAt),
        ),
      )
      // The host's own ordering wins; creation time only breaks ties.
      .orderBy(asc(experiences.sortOrder), desc(experiences.createdAt));

    return rows.map((row) => toExperienceResponse(row.experiences, row.categories));
  }

  /**
   * Whether a published experience belongs to the given host. Used when a
   * booking optionally references an example experience as context — it must be
   * one of that host's own.
   */
  async isPublishedExampleOfHost(experienceId: string, hostId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: experiences.id })
      .from(experiences)
      .where(
        and(
          eq(experiences.id, experienceId),
          eq(experiences.hostId, hostId),
          eq(experiences.status, 'PUBLISHED'),
          isNull(experiences.deletedAt),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  /** Full detail for one published example experience (secondary read). */
  async getExperienceById(id: string): Promise<ExperienceDetailResponse> {
    const [row] = await this.db
      .select()
      .from(experiences)
      .innerJoin(categories, eq(experiences.categoryId, categories.id))
      .where(
        and(
          eq(experiences.id, id),
          eq(experiences.status, 'PUBLISHED'),
          isNull(experiences.deletedAt),
        ),
      )
      .limit(1);

    if (!row) {
      throw new NotFoundException({
        code: 'EXPERIENCE_NOT_FOUND',
        message: 'Experience not found.',
      });
    }

    return toExperienceDetailResponse(row.experiences, row.categories);
  }
}
