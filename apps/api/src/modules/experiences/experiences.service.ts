import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq } from 'drizzle-orm';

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
      .where(and(eq(experiences.hostId, hostId), eq(experiences.status, 'PUBLISHED')))
      .orderBy(desc(experiences.createdAt));

    return rows.map((row) => toExperienceResponse(row.experiences, row.categories));
  }

  /** Full detail for one published example experience (secondary read). */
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
}
