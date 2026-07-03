import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { AppConfigService } from '../../config/app-config.service';
import { AppConfigModule } from '../../config/config.module';
import { JwtAuthGuard } from './jwt-auth.guard';

/**
 * Cross-cutting authentication wiring: configures the JWT signing/verification
 * secret and exposes {@link JwtAuthGuard} and {@link JwtService} application-wide.
 * Token issuance itself lives in the Identity domain.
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
  providers: [JwtAuthGuard],
  exports: [JwtModule, JwtAuthGuard],
})
export class AuthModule {}
