import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';

import { DRIZZLE } from '../../infrastructure/database/database.constants';
import type { Database } from '../../infrastructure/database/drizzle.provider';
import { REFERENCE_SEQUENCES, type ReferenceKind, formatReference } from './reference';

/**
 * Issues human-quotable references for every domain.
 *
 * The counter comes from a Postgres sequence, so two concurrent creates can
 * never take the same number — the reason this is a shared service rather than
 * a helper each module reimplements.
 */
@Injectable()
export class ReferenceService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async next(kind: ReferenceKind): Promise<string> {
    const result = await this.db.execute<{ nextval: string }>(
      sql.raw(`SELECT nextval('${REFERENCE_SEQUENCES[kind]}')`),
    );
    const rows = result as unknown as { nextval: string }[];
    return formatReference(kind, Number(rows[0]!.nextval));
  }
}
