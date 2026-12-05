import { Module } from '@nestjs/common';
import { PrismaScreeningRepository } from '../../infrastructure/screening/prisma-screening.repository';
import { RedisScreeningEventsAdapter } from '../../infrastructure/screening/redis-screening-events.adapter';
import { AnalyzeScreeningProcessor } from './application/analyze-screening.processor';
import { SCREENING_EVENTS_PORT } from './application/ports/screening-events.port';
import { SCREENING_REPOSITORY_PORT } from './application/ports/screening-repository.port';
import { ScreeningService } from './application/screening.service';
import { ScreeningsController } from './presentation/screenings.controller';

@Module({
  controllers: [ScreeningsController],
  providers: [
    PrismaScreeningRepository,
    {
      provide: SCREENING_REPOSITORY_PORT,
      useExisting: PrismaScreeningRepository,
    },
    RedisScreeningEventsAdapter,
    {
      provide: SCREENING_EVENTS_PORT,
      useExisting: RedisScreeningEventsAdapter,
    },
    ScreeningService,
    AnalyzeScreeningProcessor,
  ],
  exports: [
    SCREENING_REPOSITORY_PORT,
    SCREENING_EVENTS_PORT,
    ScreeningService,
    AnalyzeScreeningProcessor,
  ],
})
export class ScreeningModule {}
