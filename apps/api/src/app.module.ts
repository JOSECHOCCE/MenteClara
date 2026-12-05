import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { BackupModule } from './infrastructure/backup/backup.module';
import { CacheModule } from './infrastructure/cache/cache.module';
import { CryptoModule } from './infrastructure/crypto/crypto.module';
import { DatabaseModule } from './infrastructure/database/database.module';
import { QueueModule } from './infrastructure/queue/queue.module';
import { StorageModule } from './infrastructure/storage/storage.module';

@Module({
  imports: [
    DatabaseModule,
    CryptoModule,
    CacheModule,
    QueueModule,
    StorageModule,
    BackupModule,
    HealthModule,
  ],
})
export class AppModule {}
