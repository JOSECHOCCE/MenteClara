import { Global, Module } from '@nestjs/common';
import { PrismaConsentRepository } from '../../infrastructure/identity/prisma-consent.repository';
import { PrismaIdentityRepository } from '../../infrastructure/identity/prisma-identity.repository';
import { AdminUsersService } from './application/admin-users.service';
import { AuthService } from './application/auth.service';
import { ConsentsService } from './application/consents.service';
import { FacultiesService } from './application/faculties.service';
import { CONSENT_REPOSITORY_PORT } from './application/ports/consent-repository.port';
import { IDENTITY_REPOSITORY_PORT } from './application/ports/identity-repository.port';
import { PublicCalmService } from './application/public-calm.service';
import { AdminUsersController } from './presentation/admin-users.controller';
import { AuthController } from './presentation/auth.controller';
import { ConsentsController } from './presentation/consents.controller';
import { ClinicalPrivacyGuard } from './presentation/guards/clinical-privacy.guard';
import { CsrfGuard } from './presentation/guards/csrf.guard';
import { RedisRateLimitGuard } from './presentation/guards/redis-rate-limit.guard';
import { RequireActiveConsentGuard } from './presentation/guards/require-active-consent.guard';
import { RolesGuard } from './presentation/guards/roles.guard';
import { SessionGuard } from './presentation/guards/session.guard';
import { PublicCalmController } from './presentation/public-calm.controller';
import { PublicFacultiesController } from './presentation/public-faculties.controller';

@Global()
@Module({
  controllers: [
    PublicFacultiesController,
    PublicCalmController,
    AuthController,
    ConsentsController,
    AdminUsersController,
  ],
  providers: [
    PrismaIdentityRepository,
    {
      provide: IDENTITY_REPOSITORY_PORT,
      useExisting: PrismaIdentityRepository,
    },
    PrismaConsentRepository,
    {
      provide: CONSENT_REPOSITORY_PORT,
      useExisting: PrismaConsentRepository,
    },
    FacultiesService,
    AuthService,
    ConsentsService,
    PublicCalmService,
    AdminUsersService,
    SessionGuard,
    CsrfGuard,
    RolesGuard,
    RedisRateLimitGuard,
    RequireActiveConsentGuard,
    ClinicalPrivacyGuard,
  ],
  exports: [
    IDENTITY_REPOSITORY_PORT,
    CONSENT_REPOSITORY_PORT,
    ConsentsService,
    SessionGuard,
    CsrfGuard,
    RolesGuard,
    RedisRateLimitGuard,
    RequireActiveConsentGuard,
    ClinicalPrivacyGuard,
  ],
})
export class IdentityModule {}
