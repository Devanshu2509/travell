import { IsArray, IsIn, IsObject, IsOptional, IsString } from 'class-validator';

import { APPLICATION_SECTIONS, type ApplicationSection } from '../application-form';

/**
 * Autosave payload for one step. Everything is optional so the client can save a
 * section, the step pointer, and progress independently. Section data is stored
 * as-is (validated only on submit).
 */
export class SaveStepDto {
  @IsOptional()
  @IsIn([...APPLICATION_SECTIONS])
  section?: ApplicationSection;

  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  currentStep?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  completedSteps?: string[];
}
