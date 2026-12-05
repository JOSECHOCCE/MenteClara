import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { CacheModule } from './infrastructure/cache/cache.module';

@Module({
  imports: [CacheModule, HealthModule],
})
export class AppModule {}
