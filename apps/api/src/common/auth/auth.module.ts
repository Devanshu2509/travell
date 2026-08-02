import { Global, Module } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';

import { AppConfigService } from '../../config/app-config.service';
import { AppConfigModule } from '../../config/config.module';
import { ADMIN_JWT } from './admin-jwt.constants';
import { AdminJwtAuthGuard } from './admin-jwt.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

/**
 * Cross-cutting authentication wiring: configures the JWT signing/verification
 * secret and exposes {@link JwtAuthGuard} and {@link JwtService} application-wide.
 * Token issuance itself lives in the Identity domain.
 *
 * Two signers live here, not one. The default {@link JwtService} signs and
 * verifies marketplace tokens; {@link ADMIN_JWT} does the same for the admin
 * panel with its own secret. Isolation between an operator token and a traveller
 * token is therefore cryptographic, rather than a claim check somebody has to
 * remember to write on every route.
 */
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [AppConfigModule],
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        secret: config.auth.accessSecret,
        signOptions: { expiresIn: config.auth.accessTtlSeconds },
      }),
    }),
  ],
  providers: [
    JwtAuthGuard,
    AdminJwtAuthGuard,
    RolesGuard,
    {
      provide: ADMIN_JWT,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) =>
        new JwtService({
          secret: config.adminAuth.accessSecret,
          signOptions: { expiresIn: config.adminAuth.accessTtlSeconds },
        }),
    },
  ],
  exports: [JwtModule, JwtAuthGuard, AdminJwtAuthGuard, RolesGuard, ADMIN_JWT],
})
export class AuthModule {}
