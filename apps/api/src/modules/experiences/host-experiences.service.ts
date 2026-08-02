import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';

import {
  EXPERIENCE_CREATED,
  EXPERIENCE_DELETED,
  EXPERIENCE_UPDATED,
  type HostExperienceEvent,
} from '../../common/events/domain-events';
import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import {
  type ExperienceResponse,
  toCategoryResponse,
  toExperienceResponse,
} from './experience-response';
import {
  type ExperienceRow,
  type NewExperienceRow,
  categories,
  experiences,
} from './experiences.schema';
import {
  MAX_EXPERIENCES_PER_HOST,
  type HostExperienceForm,
  type HostExperiencePatch,
  validateExperienceForm,
  validateExperiencePatch,
} from './host-experience-form';

/** A host's own view of an example experience, including unpublished ones. */
export interface HostExperienceResponse extends ExperienceResponse {
  sortOrder: number;
  isArchived: boolean;
  updatedAt: number;
}

/**
 * A host's management of their own example experiences.
 *
 * Separate from `ExperiencesService` (which serves the public, published reads)
 * because the two have opposite defaults: the marketplace shows only PUBLISHED
 * and never a deleted row, while a host must see their drafts and archives in
 * order to work on them. Mixing both into one service would mean every query
 * carrying a "who's asking" flag.
 *
 * Nothing is booked against an experience — these are portfolio items — so there
 * is no lifecycle here beyond publish/archive and the host's own ordering.
 */
@Injectable()
export class HostExperiencesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly events: EventEmitter2,
  ) {}

  /** Everything this host has written, in their chosen order. */
  async list(hostProfileId: string): Promise<HostExperienceResponse[]> {
    const rows = await this.db
      .select()
      .from(experiences)
      .innerJoin(categories, eq(experiences.categoryId, categories.id))
      .where(and(eq(experiences.hostId, hostProfileId), isNull(experiences.deletedAt)))
      .orderBy(asc(experiences.sortOrder), asc(experiences.createdAt));

    return rows.map((row) => this.present(row.experiences, row.categories));
  }

  async getById(hostProfileId: string, experienceId: string): Promise<HostExperienceResponse> {
    const row = await this.requireOwned(hostProfileId, experienceId);
    const category = await this.requireCategoryById(row.categoryId);
    return this.present(row, category);
  }

  /** Add an example. New entries start PUBLISHED — a host writes them to be seen. */
  async create(
    hostProfileId: string,
    hostUserId: string,
    input: unknown,
  ): Promise<HostExperienceResponse> {
    const form = validateExperienceForm(input);
    if (!form.success) {
      throw new BadRequestException({
        code: 'INVALID_EXPERIENCE',
        message: 'Some of the experience details are invalid.',
        details: form.issues,
      });
    }

    const count = await this.countForHost(hostProfileId);
    if (count >= MAX_EXPERIENCES_PER_HOST) {
      throw new ConflictException({
        code: 'EXPERIENCE_LIMIT_REACHED',
        message: `You can have at most ${MAX_EXPERIENCES_PER_HOST} example experiences.`,
      });
    }

    const category = await this.requireCategoryBySlug(form.data!.categorySlug);
    const nextOrder = await this.nextSortOrder(hostProfileId);

    const [row] = await this.db
      .insert(experiences)
      .values({
        ...(this.toColumns(form.data!) as NewExperienceRow),
        hostId: hostProfileId,
        categoryId: category.id,
        status: 'PUBLISHED',
        sortOrder: nextOrder,
      })
      .returning();

    this.emit(EXPERIENCE_CREATED, row!, hostProfileId, hostUserId);
    return this.present(row!, category);
  }

  /** Partial update. Only fields present in the payload are touched. */
  async update(
    hostProfileId: string,
    hostUserId: string,
    experienceId: string,
    input: unknown,
  ): Promise<HostExperienceResponse> {
    const existing = await this.requireOwned(hostProfileId, experienceId);

    const patch = validateExperiencePatch(input);
    if (!patch.success) {
      throw new BadRequestException({
        code: 'INVALID_EXPERIENCE',
        message: 'Some of the experience details are invalid.',
        details: patch.issues,
      });
    }

    const changes = this.toColumns(patch.data);
    let category = await this.requireCategoryById(existing.categoryId);
    if (patch.data.categorySlug) {
      category = await this.requireCategoryBySlug(patch.data.categorySlug);
      changes.categoryId = category.id;
    }

    const [row] = await this.db
      .update(experiences)
      .set(changes)
      .where(eq(experiences.id, experienceId))
      .returning();

    this.emit(EXPERIENCE_UPDATED, row!, hostProfileId, hostUserId);
    return this.present(row!, category);
  }

  /** Hide an example without losing it — the host may bring it back. */
  async archive(
    hostProfileId: string,
    hostUserId: string,
    experienceId: string,
  ): Promise<HostExperienceResponse> {
    return this.setStatus(hostProfileId, hostUserId, experienceId, 'ARCHIVED');
  }

  async restore(
    hostProfileId: string,
    hostUserId: string,
    experienceId: string,
  ): Promise<HostExperienceResponse> {
    return this.setStatus(hostProfileId, hostUserId, experienceId, 'PUBLISHED');
  }

  /**
   * Soft-delete. The row survives because bookings may reference it as the
   * example that inspired them, and that context must not vanish from history.
   */
  async remove(hostProfileId: string, hostUserId: string, experienceId: string): Promise<void> {
    await this.requireOwned(hostProfileId, experienceId);
    const [row] = await this.db
      .update(experiences)
      .set({ deletedAt: Date.now(), status: 'ARCHIVED' })
      .where(eq(experiences.id, experienceId))
      .returning();
    this.emit(EXPERIENCE_DELETED, row!, hostProfileId, hostUserId);
  }

  /**
   * Set the host's display order. Ids not listed keep their place after the
   * ones that were, so a partial reorder cannot silently shuffle the rest.
   */
  async reorder(hostProfileId: string, orderedIds: string[]): Promise<HostExperienceResponse[]> {
    if (orderedIds.length === 0) {
      return this.list(hostProfileId);
    }

    const owned = await this.db
      .select({ id: experiences.id })
      .from(experiences)
      .where(
        and(
          eq(experiences.hostId, hostProfileId),
          isNull(experiences.deletedAt),
          inArray(experiences.id, orderedIds),
        ),
      );
    if (owned.length !== orderedIds.length) {
      throw new BadRequestException({
        code: 'EXPERIENCE_NOT_OWNED',
        message: 'One or more experiences do not belong to you.',
      });
    }

    await this.db.transaction(async (tx) => {
      for (const [index, id] of orderedIds.entries()) {
        await tx.update(experiences).set({ sortOrder: index }).where(eq(experiences.id, id));
      }
    });

    return this.list(hostProfileId);
  }

  /** How many live examples a host has — drives the completeness checklist. */
  async countForHost(hostProfileId: string): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(experiences)
      .where(and(eq(experiences.hostId, hostProfileId), isNull(experiences.deletedAt)));
    return row?.count ?? 0;
  }

  // ---------------- internals ----------------

  private async setStatus(
    hostProfileId: string,
    hostUserId: string,
    experienceId: string,
    status: ExperienceRow['status'],
  ): Promise<HostExperienceResponse> {
    await this.requireOwned(hostProfileId, experienceId);
    const [row] = await this.db
      .update(experiences)
      .set({ status })
      .where(eq(experiences.id, experienceId))
      .returning();

    this.emit(EXPERIENCE_UPDATED, row!, hostProfileId, hostUserId);
    return this.present(row!, await this.requireCategoryById(row!.categoryId));
  }

  private async requireOwned(hostProfileId: string, experienceId: string): Promise<ExperienceRow> {
    const [row] = await this.db
      .select()
      .from(experiences)
      .where(and(eq(experiences.id, experienceId), isNull(experiences.deletedAt)))
      .limit(1);
    if (!row) {
      throw new NotFoundException({
        code: 'EXPERIENCE_NOT_FOUND',
        message: 'Experience not found.',
      });
    }
    if (row.hostId !== hostProfileId) {
      throw new NotFoundException({
        code: 'EXPERIENCE_NOT_FOUND',
        message: 'Experience not found.',
      });
    }
    return row;
  }

  private async requireCategoryBySlug(slug: string) {
    const [row] = await this.db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
    if (!row) {
      throw new BadRequestException({
        code: 'UNKNOWN_CATEGORY',
        message: `Unknown category: ${slug}.`,
      });
    }
    return row;
  }

  private async requireCategoryById(id: string) {
    const [row] = await this.db.select().from(categories).where(eq(categories.id, id)).limit(1);
    if (!row) {
      throw new BadRequestException({ code: 'UNKNOWN_CATEGORY', message: 'Unknown category.' });
    }
    return row;
  }

  private async nextSortOrder(hostProfileId: string): Promise<number> {
    const [row] = await this.db
      .select({ max: sql<number>`coalesce(max(${experiences.sortOrder}), -1)::int` })
      .from(experiences)
      .where(and(eq(experiences.hostId, hostProfileId), isNull(experiences.deletedAt)));
    return (row?.max ?? -1) + 1;
  }

  /** Map the validated form onto database columns, skipping absent fields. */
  private toColumns(form: HostExperienceForm | HostExperiencePatch): Record<string, unknown> {
    const changes: Record<string, unknown> = {};
    const assign = (key: string, value: unknown) => {
      if (value !== undefined) {
        changes[key] = value;
      }
    };

    assign('title', form.title);
    assign('shortDescription', form.shortDescription);
    assign('fullDescription', form.fullDescription);
    assign('coverImageUrl', form.coverImageUrl);
    assign('galleryImages', form.galleryImages);
    assign('city', form.city);
    assign('country', form.country);
    assign('durationMinutes', form.durationMinutes);
    assign('language', form.language);
    assign('maxParticipants', form.maxParticipants);
    assign('meetingPoint', form.meetingPoint);
    assign('whatsIncluded', form.whatsIncluded);
    assign('whatToBring', form.whatToBring);
    assign('cancellationPolicy', form.cancellationPolicy);
    assign('safetyInformation', form.safetyInformation);
    if (form.price) {
      changes.priceAmount = form.price.amount;
      changes.priceCurrency = form.price.currency.toUpperCase();
    }
    return changes;
  }

  private present(
    row: ExperienceRow,
    category: Parameters<typeof toCategoryResponse>[0],
  ): HostExperienceResponse {
    return {
      ...toExperienceResponse(row, category),
      sortOrder: row.sortOrder,
      isArchived: row.status === 'ARCHIVED',
      updatedAt: row.updatedAt,
    };
  }

  private emit(name: string, row: ExperienceRow, hostProfileId: string, hostUserId: string): void {
    const event: HostExperienceEvent = {
      experienceId: row.id,
      hostProfileId,
      hostUserId,
      at: Date.now(),
    };
    this.events.emit(name, event);
  }
}
