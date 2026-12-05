import { Module } from '@nestjs/common';
import { PrismaCheckinsRepository } from '../../infrastructure/checkins/prisma-checkins.repository';
import { CheckinsService } from './application/checkins.service';
import { CHECKINS_REPOSITORY_PORT } from './application/ports/checkins-repository.port';
import { CheckinsController } from './presentation/checkins.controller';

@Module({
  controllers: [CheckinsController],
  providers: [
    PrismaCheckinsRepository,
    {
      provide: CHECKINS_REPOSITORY_PORT,
      useExisting: PrismaCheckinsRepository,
    },
    CheckinsService,
  ],
  exports: [CHECKINS_REPOSITORY_PORT, CheckinsService],
})
export class CheckinsModule {}
