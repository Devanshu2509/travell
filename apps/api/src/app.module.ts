import { Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';

import { AuthModule } from './common/auth/auth.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { AppConfigModule } from './config/config.module';
import { DatabaseModule } from './infrastructure/database/database.module';
import { LoggingModule } from './infrastructure/logging/logging.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { HealthModule } from './health/health.module';

import { IdentityModule } from './modules/identity/identity.module';
import { UsersModule } from './modules/users/users.module';
import { HostingModule } from './modules/hosting/hosting.module';
import { HostsModule } from './modules/hosts/hosts.module';
import { VerificationModule } from './modules/verification/verification.module';
import { DiscoveryModule } from './modules/discovery/discovery.module';
import { ExperiencesModule } from './modules/experiences/experiences.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { TrustModule } from './modules/trust/trust.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AiModule } from './modules/ai/ai.module';
import { AdministrationModule } from './modules/administration/administration.module';

/**
 * Root application module.
 *
 * Wires the engineering foundation (configuration, logging, database, Redis
 * placeholder, health) and registers the empty domain modules that establish
 * business boundaries. Global cross-cutting behavior — exception handling,
 * response serialization, and input validation — is registered here via the
 * APP_* tokens so it participates in dependency injection.
 */
@Module({
  imports: [
    // --- Engineering foundation ---
    AppConfigModule,
    LoggingModule,
    DatabaseModule,
    RedisModule,
    AuthModule,
    HealthModule,

    // --- Business domains (empty placeholders) ---
    IdentityModule,
    UsersModule,
    HostingModule,
    HostsModule,
    VerificationModule,
    DiscoveryModule,
    ExperiencesModule,
    BookingsModule,
    PaymentsModule,
    MessagingModule,
    TrustModule,
    NotificationsModule,
    AiModule,
    AdministrationModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
export class AppModule {}
