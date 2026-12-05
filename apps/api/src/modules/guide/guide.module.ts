import { Module } from '@nestjs/common';
import { PrismaGuideRepository } from '../../infrastructure/guide/prisma-guide.repository';
import { GuideService } from './application/guide.service';
import { GUIDE_REPOSITORY_PORT } from './application/ports/guide-repository.port';
import { AdminGuideController } from './presentation/admin-guide.controller';
import { PublicGuideController } from './presentation/public-guide.controller';

@Module({
  controllers: [PublicGuideController, AdminGuideController],
  providers: [
    PrismaGuideRepository,
    {
      provide: GUIDE_REPOSITORY_PORT,
      useExisting: PrismaGuideRepository,
    },
    GuideService,
  ],
  exports: [GUIDE_REPOSITORY_PORT, GuideService],
})
export class GuideModule {}
