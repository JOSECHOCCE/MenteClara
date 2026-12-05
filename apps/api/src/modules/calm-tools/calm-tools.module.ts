import { Module } from '@nestjs/common';
import { PrismaCalmToolsRepository } from '../../infrastructure/calm-tools/prisma-calm-tools.repository';
import { CalmToolsService } from './application/calm-tools.service';
import { CALM_TOOLS_REPOSITORY_PORT } from './application/ports/calm-tools-repository.port';
import { CalmToolsController } from './presentation/calm-tools.controller';

@Module({
  controllers: [CalmToolsController],
  providers: [
    PrismaCalmToolsRepository,
    {
      provide: CALM_TOOLS_REPOSITORY_PORT,
      useExisting: PrismaCalmToolsRepository,
    },
    CalmToolsService,
  ],
  exports: [CALM_TOOLS_REPOSITORY_PORT, CalmToolsService],
})
export class CalmToolsModule {}
