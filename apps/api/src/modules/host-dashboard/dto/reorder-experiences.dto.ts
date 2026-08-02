import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';

import { MAX_EXPERIENCES_PER_HOST } from '../../experiences/host-experience-form';

/**
 * The host's portfolio order, as a full list of ids.
 *
 * Validated rather than read loosely off the body: a misspelled key used to
 * arrive as an empty list and reorder nothing while still answering 200, which
 * looks to the client exactly like a successful save.
 */
export class ReorderExperiencesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_EXPERIENCES_PER_HOST)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  experienceIds!: string[];
}
