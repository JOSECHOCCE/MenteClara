import { Module } from '@nestjs/common';
import { PrismaContextPassesRepository } from '../../infrastructure/context-passes/prisma-context-passes.repository';
import { CheckinsModule } from '../checkins/checkins.module';
import { ContextPassesService } from './application/context-passes.service';
import { CONTEXT_PASSES_REPOSITORY_PORT } from './application/ports/context-passes-repository.port';
import { ContextPassesController } from './presentation/context-passes.controller';
import { PsychologistPassesController } from './presentation/psychologist-passes.controller';

@Module({
  imports: [CheckinsModule],
  controllers: [ContextPassesController, PsychologistPassesController],
  providers: [
    PrismaContextPassesRepository,
    {
      provide: CONTEXT_PASSES_REPOSITORY_PORT,
      useExisting: PrismaContextPassesRepository,
    },
    ContextPassesService,
  ],
  exports: [CONTEXT_PASSES_REPOSITORY_PORT, ContextPassesService],
})
export class ContextPassesModule {}
