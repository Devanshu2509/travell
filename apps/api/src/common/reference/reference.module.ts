import { Global, Module } from '@nestjs/common';

import { ReferenceService } from './reference.service';

/**
 * Reference generation is cross-cutting — every domain needs it and none owns
 * it — so it is registered globally rather than imported by each module.
 */
@Global()
@Module({
  providers: [ReferenceService],
  exports: [ReferenceService],
})
export class ReferenceModule {}
