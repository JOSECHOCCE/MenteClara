import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { AiModule } from './infrastructure/ai/ai.module';
import { AuditModule } from './infrastructure/audit/audit.module';
import { BackupModule } from './infrastructure/backup/backup.module';
import { CacheModule } from './infrastructure/cache/cache.module';
import { CryptoModule } from './infrastructure/crypto/crypto.module';
import { DatabaseModule } from './infrastructure/database/database.module';
import { QueueModule } from './infrastructure/queue/queue.module';
import { SecurityModule } from './infrastructure/security/security.module';
import { StorageModule } from './infrastructure/storage/storage.module';
import { AiSafetyModule } from './modules/ai-safety/ai-safety.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { CalmToolsModule } from './modules/calm-tools/calm-tools.module';
import { CheckinsModule } from './modules/checkins/checkins.module';
import { ContextPassesModule } from './modules/context-passes/context-passes.module';
import { GuideModule } from './modules/guide/guide.module';
import { IdentityModule } from './modules/identity/identity.module';
import { RagModule } from './modules/rag/rag.module';
import { ScreeningModule } from './modules/screening/screening.module';

@Module({
  imports: [
    DatabaseModule,
    CryptoModule,
    AuditModule,
    CacheModule,
    AiModule,
    AiSafetyModule,
    SecurityModule,
    QueueModule,
    StorageModule,
    BackupModule,
    RagModule,
    IdentityModule,
    GuideModule,
    ScreeningModule,
    CalmToolsModule,
    CheckinsModule,
    ContextPassesModule,
    AnalyticsModule,
    HealthModule,
  ],
})
export class AppModule {}
