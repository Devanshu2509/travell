import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import type { AppConfigService } from '../../config/app-config.service';

export const DOCS_PATH = 'docs';

/**
 * Interactive API reference at `/docs`.
 *
 * Two bearer schemes are declared rather than one, because this API has two
 * unrelated token families: a marketplace token from `/auth/*` and an operator
 * token from `/admin/auth/login`. A single "Authorize" box would invite pasting
 * the wrong one into an endpoint that will never accept it, and the resulting
 * 401 tells you nothing about why.
 *
 * Disabled in production. The document enumerates every route and payload shape
 * in the platform, which is a map an attacker would otherwise have to build by
 * hand — worth publishing to a team, not to the internet.
 */
export function setupSwagger(app: INestApplication, config: AppConfigService): boolean {
  if (config.isProduction) {
    return false;
  }

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Travell API')
      .setDescription(
        [
          'REST API for the Travell marketplace and its admin panel.',
          '',
          'Two independent authentication schemes:',
          '',
          '- **app** — traveller/host tokens from `POST /auth/otp/verify` or `POST /auth/password/login`.',
          '- **admin** — operator tokens from `POST /admin/auth/login`. Signed with a different secret;',
          '  an app token is rejected on every `/admin/*` route and vice versa.',
          '',
          'Every response is wrapped in `{ "data": ... }`; failures answer',
          '`{ "error": { "code", "message", "details?" } }`.',
        ].join('\n'),
      )
      .setVersion('1')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'app')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'admin')
      .build(),
  );

  SwaggerModule.setup(DOCS_PATH, app, document, {
    jsonDocumentUrl: `${DOCS_PATH}/json`,
    swaggerOptions: {
      // Operators live in this page all day; losing the token on every reload
      // and having every tag expanded are both needless friction.
      persistAuthorization: true,
      docExpansion: 'none',
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
      displayRequestDuration: true,
    },
  });

  return true;
}
