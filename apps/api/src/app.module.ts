import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { CacheModule } from './infrastructure/cache/cache.module';
import { QueueModule } from './infrastructure/queue/queue.module';
import { StorageModule } from './infrastructure/storage/storage.module';

@Module({
  imports: [CacheModule, QueueModule, StorageModule, HealthModule],
})
export class AppModule {}
