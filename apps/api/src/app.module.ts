import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { CacheModule } from './infrastructure/cache/cache.module';
import { QueueModule } from './infrastructure/queue/queue.module';

@Module({
  imports: [CacheModule, QueueModule, HealthModule],
})
export class AppModule {}
