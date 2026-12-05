import { Global, Module } from '@nestjs/common';
import { PrismaIdentityRepository } from '../../infrastructure/identity/prisma-identity.repository';
import { AdminUsersService } from './application/admin-users.service';
import { AuthService } from './application/auth.service';
import { FacultiesService } from './application/faculties.service';
import { IDENTITY_REPOSITORY_PORT } from './application/ports/identity-repository.port';
import { AdminUsersController } from './presentation/admin-users.controller';
import { AuthController } from './presentation/auth.controller';
import { CsrfGuard } from './presentation/guards/csrf.guard';
import { RedisRateLimitGuard } from './presentation/guards/redis-rate-limit.guard';
import { RolesGuard } from './presentation/guards/roles.guard';
import { SessionGuard } from './presentation/guards/session.guard';
import { PublicFacultiesController } from './presentation/public-faculties.controller';

@Global()
@Module({
  controllers: [PublicFacultiesController, AuthController, AdminUsersController],
  providers: [
    PrismaIdentityRepository,
    {
      provide: IDENTITY_REPOSITORY_PORT,
      useExisting: PrismaIdentityRepository,
    },
    FacultiesService,
    AuthService,
    AdminUsersService,
    SessionGuard,
    CsrfGuard,
    RolesGuard,
    RedisRateLimitGuard,
  ],
  exports: [IDENTITY_REPOSITORY_PORT, SessionGuard, CsrfGuard, RolesGuard, RedisRateLimitGuard],
})
export class IdentityModule {}
