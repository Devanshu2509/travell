import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type SQL, and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database, DbExecutor } from '../../infrastructure/database/drizzle.provider';
import type { CategoryResponse } from '../experiences/experience-response';
import { ExperiencesService } from '../experiences/experiences.service';
import { UsersService } from '../users/users.service';
import { EventEmitter2 } from '@nestjs/event-emitter';

import {
  HOST_PROFILE_CREATED,
  HOST_PROFILE_PAUSED,
  HOST_PROFILE_PUBLISHED,
  HOST_PROFILE_UNPUBLISHED,
  HOST_PROFILE_UPDATED,
  type HostProfileEvent,
} from '../../common/events/domain-events';
import { HostExperiencesService } from '../experiences/host-experiences.service';
import { type ProfileCompleteness, computeCompleteness } from './host-profile-completeness';
import { validateProfileForm, validateProfilePatch } from './host-profile-form';
import { canTransition } from './host-profile-status';
import {
  type HostProfileRow,
  type NewHostProfileRow,
  hostProfileEvents,
  hostProfiles,
} from './host-profile.schema';
import {
  type HostDiscoverResponse,
  type HostHomeFeedResponse,
  type HostProfileResponse,
  type HostSummaryResponse,
  type MyHostProfileResponse,
  toHostProfileResponse,
  toHostSummaryResponse,
  toMyHostProfileResponse,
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

/** Who did it, from what, and why — the audit metadata on a profile event. */
interface ProfileEventOptions {
  actorId: string;
  fromStatus?: HostProfileRow['status'];
  actorType?: 'HOST' | 'ADMIN' | 'SYSTEM';
  /** The operator's note. Kept because "why was this host paused?" is the question. */
  message?: string | null;
  /** Joins a caller's transaction. Only {@link recordProfileEvent} honours it. */
  executor?: DbExecutor;
}

/** Domain event name → the type written to `host_profile_events`. */
const PROFILE_EVENT_TYPES: Record<string, string> = {
  [HOST_PROFILE_CREATED]: 'CREATED',
  [HOST_PROFILE_UPDATED]: 'UPDATED',
  [HOST_PROFILE_PUBLISHED]: 'PUBLISHED',
  [HOST_PROFILE_PAUSED]: 'PAUSED',
  [HOST_PROFILE_UNPUBLISHED]: 'UNPUBLISHED',
};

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
    private readonly hostExperiencesService: HostExperiencesService,
    private readonly usersService: UsersService,
    private readonly events: EventEmitter2,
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

  /**
   * The raw row for a published, non-deleted host profile — or null.
   * Used by other domains (e.g. Bookings) that must verify a host is bookable
   * without paying for the full profile projection.
   */
  async findPublishedById(id: string): Promise<HostProfileRow | null> {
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
    return row ?? null;
  }

  /** A host profile by its own id, in any status — or null. */
  async findProfileById(id: string): Promise<HostProfileRow | null> {
    const [row] = await this.db
      .select()
      .from(hostProfiles)
      .where(and(eq(hostProfiles.id, id), isNull(hostProfiles.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  /** The host profile owned by a user, in any status — or null if they have none. */
  async findProfileByUserId(userId: string): Promise<HostProfileRow | null> {
    const [row] = await this.db
      .select()
      .from(hostProfiles)
      .where(and(eq(hostProfiles.userId, userId), isNull(hostProfiles.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  /** Lightweight identity for a set of host profiles (list projections). */
  async findSummariesByIds(ids: string[]): Promise<Map<string, HostProfileRow>> {
    if (ids.length === 0) {
      return new Map();
    }
    const rows = await this.db.select().from(hostProfiles).where(inArray(hostProfiles.id, ids));
    return new Map(rows.map((row) => [row.id, row]));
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
  async ensureProfileFromApplication(
    userId: string,
    formData: ApplicationFormData,
    executor: DbExecutor = this.db,
  ): Promise<void> {
    const [existing] = await executor
      .select({ id: hostProfiles.id })
      .from(hostProfiles)
      .where(eq(hostProfiles.userId, userId))
      .limit(1);
    if (existing) {
      return;
    }

    const [profile] = await executor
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
        await executor.insert(hostSpecialties).values(links);
      }
    }

    // "This host profile came into existence, and it came from an approval."
    // Recorded on the caller's executor so the profile and the record of its
    // creation commit or roll back together. Written as SYSTEM because approval
    // creates the profile; the operator's own decision is already recorded
    // against the application.
    await this.recordProfileEvent(HOST_PROFILE_CREATED, profile!, {
      actorId: userId,
      actorType: 'SYSTEM',
      message: 'Draft profile created from an approved host application.',
      executor,
    });
  }

  // ---------------- Owner (the host editing their own profile) ----------------

  /** The signed-in host's own profile, with publish readiness. */
  async getMyProfile(userId: string): Promise<MyHostProfileResponse> {
    await this.requireApprovedHost(userId);
    const row = await this.requireOwnProfile(userId);
    return this.toOwnerResponse(row);
  }

  /**
   * The caller's host profile, or 403 if they are not an approved host.
   *
   * The single gate every host-only route goes through, so "traveller cannot
   * reach the dashboard" is enforced in one place rather than re-checked per
   * controller.
   */
  async requireApprovedHostProfile(userId: string): Promise<HostProfileRow> {
    await this.requireApprovedHost(userId);
    return this.requireOwnProfile(userId);
  }

  /**
   * Replace the whole profile (PUT). Unlike PATCH, every field must be present —
   * a full replace that silently kept omitted values would not be a replace, and
   * a host clearing their gallery must be able to say so.
   */
  async replaceMyProfile(userId: string, input: unknown): Promise<MyHostProfileResponse> {
    await this.requireApprovedHost(userId);
    const existing = await this.requireOwnProfile(userId);

    const form = validateProfileForm(input);
    if (!form.success) {
      throw new BadRequestException({
        code: 'INVALID_HOST_PROFILE',
        message: 'Some of the profile details are invalid.',
        details: form.issues,
      });
    }

    const data = form.data!;
    const [row] = await this.db
      .update(hostProfiles)
      .set({
        displayName: data.displayName,
        headline: data.headline,
        bio: data.bio,
        primaryCity: data.primaryCity,
        country: data.country,
        cities: data.cities,
        languages: data.languages,
        avatarUrl: data.avatarUrl,
        heroImageUrl: data.heroImageUrl,
        galleryImages: data.galleryImages,
        fromPriceAmount: data.fromPrice?.amount ?? null,
        fromPriceCurrency: data.fromPrice?.currency.toUpperCase() ?? null,
        socials: data.socials,
        yearsOfExperience: data.yearsOfExperience,
        meetingPointNotes: data.meetingPointNotes,
      })
      .where(eq(hostProfiles.id, existing.id))
      .returning();

    await this.replaceSpecialties(existing.id, data.specialties);
    await this.emitProfileEvent(HOST_PROFILE_UPDATED, row!, { actorId: userId });
    return this.toOwnerResponse(row!);
  }

  /**
   * Partial update of the host's own profile. Only fields present in the payload
   * are touched; empty optional strings clear the field (stored as null), matching
   * the users-profile convention. Specialties are rewritten in the join table.
   * Editing never changes `status` — publishing is a separate, explicit action.
   */
  async updateMyProfile(userId: string, input: unknown): Promise<MyHostProfileResponse> {
    await this.requireApprovedHost(userId);
    const existing = await this.requireOwnProfile(userId);

    const patch = validateProfilePatch(input);
    if (!patch.success) {
      throw new BadRequestException({
        code: 'INVALID_HOST_PROFILE',
        message: 'Some of the profile details are invalid.',
        details: patch.issues,
      });
    }
    const dto = patch.data;

    const changes: Partial<NewHostProfileRow> = {};
    if (dto.displayName !== undefined) changes.displayName = dto.displayName;
    if (dto.headline !== undefined) changes.headline = dto.headline;
    if (dto.bio !== undefined) changes.bio = dto.bio === '' ? null : dto.bio;
    if (dto.primaryCity !== undefined) changes.primaryCity = dto.primaryCity;
    if (dto.country !== undefined) changes.country = dto.country;
    if (dto.cities !== undefined) changes.cities = dto.cities;
    if (dto.languages !== undefined) changes.languages = dto.languages;
    if (dto.avatarUrl !== undefined) changes.avatarUrl = dto.avatarUrl;
    if (dto.heroImageUrl !== undefined) changes.heroImageUrl = dto.heroImageUrl;
    if (dto.galleryImages !== undefined) changes.galleryImages = dto.galleryImages;
    if (dto.socials !== undefined) changes.socials = dto.socials;
    if (dto.yearsOfExperience !== undefined) changes.yearsOfExperience = dto.yearsOfExperience;
    if (dto.meetingPointNotes !== undefined) changes.meetingPointNotes = dto.meetingPointNotes;
    if (dto.fromPrice !== undefined) {
      changes.fromPriceAmount = dto.fromPrice?.amount ?? null;
      changes.fromPriceCurrency = dto.fromPrice?.currency.toUpperCase() ?? null;
    }

    const row =
      Object.keys(changes).length > 0
        ? (
            await this.db
              .update(hostProfiles)
              .set(changes)
              .where(eq(hostProfiles.id, existing.id))
              .returning()
          )[0]!
        : existing;

    if (dto.specialties !== undefined) {
      await this.replaceSpecialties(row.id, dto.specialties);
    }

    await this.emitProfileEvent(HOST_PROFILE_UPDATED, row, { actorId: userId });
    return this.toOwnerResponse(row);
  }

  /**
   * DRAFT/PAUSED → PUBLISHED.
   *
   * Publishing requires a 100% complete profile: every checklist item is
   * something a traveller needs in order to choose this host, so a partial
   * profile competing for bookings serves nobody. Idempotent — publishing an
   * already-published profile returns the current state rather than erroring.
   */
  async publishMyProfile(userId: string): Promise<MyHostProfileResponse> {
    await this.requireApprovedHost(userId);
    const row = await this.requireOwnProfile(userId);

    if (row.status === 'PUBLISHED') {
      return this.toOwnerResponse(row);
    }
    this.assertTransition(row, 'PUBLISHED');

    const completeness = await this.completenessFor(row);
    if (!completeness.complete) {
      throw new BadRequestException({
        code: 'HOST_PROFILE_INCOMPLETE',
        message: 'Complete every section of your profile before publishing.',
        details: completeness.missing.map((item) => ({
          field: item.field,
          message: item.hint,
        })),
      });
    }

    const updated = await this.setStatus(row, 'PUBLISHED');
    await this.emitProfileEvent(HOST_PROFILE_PUBLISHED, updated, {
      actorId: userId,
      fromStatus: row.status,
    });
    return this.toOwnerResponse(updated);
  }

  /**
   * PUBLISHED → PAUSED. The host stays set up but stops appearing in the
   * marketplace — a break, not an unpublish.
   */
  async pauseMyProfile(userId: string): Promise<MyHostProfileResponse> {
    await this.requireApprovedHost(userId);
    const row = await this.requireOwnProfile(userId);

    if (row.status === 'PAUSED') {
      return this.toOwnerResponse(row);
    }
    this.assertTransition(row, 'PAUSED');

    const updated = await this.setStatus(row, 'PAUSED');
    await this.emitProfileEvent(HOST_PROFILE_PAUSED, updated, {
      actorId: userId,
      fromStatus: row.status,
    });
    return this.toOwnerResponse(updated);
  }

  /** PAUSED → PUBLISHED. Resuming re-checks completeness, in case things changed. */
  async resumeMyProfile(userId: string): Promise<MyHostProfileResponse> {
    return this.publishMyProfile(userId);
  }

  /** PUBLISHED → DRAFT. Takes the profile off the marketplace entirely. */
  async unpublishMyProfile(userId: string): Promise<MyHostProfileResponse> {
    await this.requireApprovedHost(userId);
    const row = await this.requireOwnProfile(userId);

    if (row.status === 'DRAFT') {
      return this.toOwnerResponse(row);
    }
    this.assertTransition(row, 'DRAFT');

    const updated = await this.setStatus(row, 'DRAFT');
    await this.emitProfileEvent(HOST_PROFILE_UNPUBLISHED, updated, {
      actorId: userId,
      fromStatus: row.status,
    });
    return this.toOwnerResponse(updated);
  }

  /* ------------------------- admin-initiated actions ------------------------ */

  /**
   * Operator-initiated lifecycle changes.
   *
   * These exist because the host-facing methods above are scoped to the owning
   * user — `requireApprovedHost` plus `requireOwnProfile` — and an operator is
   * neither. What they must NOT do is re-implement the transition: they resolve
   * the profile by its own id, then run the identical `assertTransition` →
   * `setStatus` → `emitProfileEvent` path, so there is exactly one definition of
   * what a legal host lifecycle move is.
   *
   * The recorded event carries `ADMIN` as the actor with the operator's id, which
   * is what puts the action in the audit trail attributed to a person.
   */
  async pauseProfileAsAdmin(
    hostProfileId: string,
    adminId: string,
    reason?: string,
  ): Promise<MyHostProfileResponse> {
    const row = await this.requireProfile(hostProfileId);

    if (row.status === 'PAUSED') {
      return this.toOwnerResponse(row);
    }
    this.assertTransition(row, 'PAUSED');

    const updated = await this.setStatus(row, 'PAUSED');
    await this.emitProfileEvent(HOST_PROFILE_PAUSED, updated, {
      actorId: adminId,
      fromStatus: row.status,
      actorType: 'ADMIN',
      message: reason ?? null,
    });
    return this.toOwnerResponse(updated);
  }

  /**
   * PAUSED → PUBLISHED, on the operator's authority.
   *
   * Completeness is re-checked exactly as it is for the host: an operator
   * resuming a profile that has since lost a required field would put an
   * incomplete host in front of travellers, and the rule does not become
   * optional because somebody senior clicked it.
   */
  async resumeProfileAsAdmin(
    hostProfileId: string,
    adminId: string,
    reason?: string,
  ): Promise<MyHostProfileResponse> {
    const row = await this.requireProfile(hostProfileId);

    if (row.status === 'PUBLISHED') {
      return this.toOwnerResponse(row);
    }
    this.assertTransition(row, 'PUBLISHED');

    const completeness = await this.completenessFor(row);
    if (!completeness.complete) {
      throw new BadRequestException({
        code: 'HOST_PROFILE_INCOMPLETE',
        message: 'This profile is missing required details and cannot be published.',
        details: completeness.missing.map((item) => ({ field: item.field, message: item.hint })),
      });
    }

    const updated = await this.setStatus(row, 'PUBLISHED');
    await this.emitProfileEvent(HOST_PROFILE_PUBLISHED, updated, {
      actorId: adminId,
      fromStatus: row.status,
      actorType: 'ADMIN',
      message: reason ?? null,
    });
    return this.toOwnerResponse(updated);
  }

  /** PUBLISHED/PAUSED → DRAFT, on the operator's authority. */
  async unpublishProfileAsAdmin(
    hostProfileId: string,
    adminId: string,
    reason?: string,
  ): Promise<MyHostProfileResponse> {
    const row = await this.requireProfile(hostProfileId);

    if (row.status === 'DRAFT') {
      return this.toOwnerResponse(row);
    }
    this.assertTransition(row, 'DRAFT');

    const updated = await this.setStatus(row, 'DRAFT');
    await this.emitProfileEvent(HOST_PROFILE_UNPUBLISHED, updated, {
      actorId: adminId,
      fromStatus: row.status,
      actorType: 'ADMIN',
      message: reason ?? null,
    });
    return this.toOwnerResponse(updated);
  }

  /**
   * A profile by its own id, or 404. The admin equivalent of `requireOwnProfile`.
   *
   * Public so the Administration layer can resolve a host with the domain's own
   * error code and message instead of writing a second "host profile not found".
   */
  async requireProfile(hostProfileId: string): Promise<HostProfileRow> {
    const row = await this.findProfileById(hostProfileId);
    if (!row) {
      throw new NotFoundException({ code: 'HOST_NOT_FOUND', message: 'Host profile not found.' });
    }
    return row;
  }

  private assertTransition(row: HostProfileRow, to: HostProfileRow['status']): void {
    if (!canTransition(row.status, to)) {
      throw new BadRequestException({
        code: 'HOST_PROFILE_INVALID_TRANSITION',
        message: `A ${row.status.toLowerCase()} profile cannot become ${to.toLowerCase()}.`,
      });
    }
  }

  private async setStatus(
    row: HostProfileRow,
    status: HostProfileRow['status'],
  ): Promise<HostProfileRow> {
    const [updated] = await this.db
      .update(hostProfiles)
      .set({ status })
      .where(eq(hostProfiles.id, row.id))
      .returning();
    return updated!;
  }

  /** The set-up checklist for a profile, including its portfolio counts. */
  async completenessFor(row: HostProfileRow): Promise<ProfileCompleteness> {
    const [specialties, experienceCount] = await Promise.all([
      this.ownSpecialties(row.id),
      this.hostExperiencesService.countForHost(row.id),
    ]);
    return computeCompleteness(row, {
      specialtyCount: specialties.length,
      experienceCount,
    });
  }

  /**
   * Writes the transition to `host_profile_events`.
   *
   * Takes an executor so it can join a caller's transaction: a profile created
   * during application approval and the record of that creation must commit or
   * roll back together, or the audit trail's first entry for a host is exactly
   * the one that goes missing.
   */
  private async recordProfileEvent(
    name: string,
    row: HostProfileRow,
    options: ProfileEventOptions,
  ): Promise<void> {
    const executor = options.executor ?? this.db;
    await executor.insert(hostProfileEvents).values({
      hostProfileId: row.id,
      type: PROFILE_EVENT_TYPES[name] ?? 'UPDATED',
      actorType: options.actorType ?? 'HOST',
      actorId: options.actorId,
      fromStatus: options.fromStatus ?? null,
      toStatus: row.status,
      message: options.message ?? null,
    });
  }

  /**
   * Records the transition and announces it.
   *
   * The in-process event is for whoever reacts now; the row is for whoever asks
   * later. Both happen here so a lifecycle change can never be published without
   * also being written down — the audit trail is only worth reading if it is
   * complete.
   *
   * Deliberately has no executor parameter: announcing inside a transaction
   * would let listeners act on state that has not committed and may yet roll
   * back. Callers writing inside a transaction use {@link recordProfileEvent}
   * and announce afterwards, if anything needs to hear about it at all.
   */
  private async emitProfileEvent(
    name: string,
    row: HostProfileRow,
    options: Omit<ProfileEventOptions, 'executor'>,
  ): Promise<void> {
    await this.recordProfileEvent(name, row, options);

    const event: HostProfileEvent = {
      hostProfileId: row.id,
      hostUserId: options.actorId,
      status: row.status,
      at: Date.now(),
    };
    await this.events.emitAsync(name, event);
  }

  /** Only an APPROVED host may read, edit or publish a host profile. */
  private async requireApprovedHost(userId: string): Promise<void> {
    const user = await this.usersService.requireUser(userId);
    if (user.hostStatus !== 'APPROVED') {
      throw new ForbiddenException({
        code: 'HOST_NOT_APPROVED',
        message: 'Your host application must be approved before you can manage a host profile.',
      });
    }
  }

  private async requireOwnProfile(userId: string): Promise<HostProfileRow> {
    const [row] = await this.db
      .select()
      .from(hostProfiles)
      .where(and(eq(hostProfiles.userId, userId), isNull(hostProfiles.deletedAt)))
      .limit(1);
    if (!row) {
      throw new NotFoundException({
        code: 'HOST_PROFILE_NOT_FOUND',
        message: 'You do not have a host profile yet.',
      });
    }
    return row;
  }

  /** Rewrite a host's specialty links to exactly the given slugs. */
  private async replaceSpecialties(hostProfileId: string, slugs: string[]): Promise<void> {
    const categories = await this.experiencesService.listCategories();
    const idBySlug = new Map(categories.map((category) => [category.slug, category.id]));

    const unknown = slugs.filter((slug) => !idBySlug.has(slug));
    if (unknown.length > 0) {
      throw new BadRequestException({
        code: 'UNKNOWN_SPECIALTY',
        message: `Unknown specialty: ${unknown.join(', ')}.`,
      });
    }

    await this.db.delete(hostSpecialties).where(eq(hostSpecialties.hostProfileId, hostProfileId));
    if (slugs.length > 0) {
      await this.db
        .insert(hostSpecialties)
        .values(slugs.map((slug) => ({ hostProfileId, categoryId: idBySlug.get(slug)! })));
    }
  }

  private async ownSpecialties(hostProfileId: string): Promise<CategoryResponse[]> {
    const index = await this.loadCategoryIndex();
    const map = await this.specialtiesByHost([hostProfileId], index);
    return map.get(hostProfileId) ?? [];
  }

  private async toOwnerResponse(row: HostProfileRow): Promise<MyHostProfileResponse> {
    const [specialties, completeness] = await Promise.all([
      this.ownSpecialties(row.id),
      this.completenessFor(row),
    ]);
    return toMyHostProfileResponse(row, specialties, completeness);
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
