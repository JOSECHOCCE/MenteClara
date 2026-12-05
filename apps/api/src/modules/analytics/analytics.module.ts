import { Module } from '@nestjs/common';
import { PrismaAnalyticsRepository } from '../../infrastructure/analytics/prisma-analytics.repository';
import { IdentityModule } from '../identity/identity.module';
import { AdminOpsService } from './application/admin-ops.service';
import { AnalyticsService } from './application/analytics.service';
import { ANALYTICS_REPOSITORY_PORT } from './application/ports/analytics-repository.port';
import { AdminAnalyticsController } from './presentation/admin-analytics.controller';
import { AdminOpsController } from './presentation/admin-ops.controller';

@Module({
  imports: [IdentityModule],
  controllers: [AdminAnalyticsController, AdminOpsController],
  providers: [
    PrismaAnalyticsRepository,
    {
      provide: ANALYTICS_REPOSITORY_PORT,
      useExisting: PrismaAnalyticsRepository,
    },
    AnalyticsService,
    AdminOpsService,
  ],
  exports: [AnalyticsService, AdminOpsService],
})
export class AnalyticsModule {}
