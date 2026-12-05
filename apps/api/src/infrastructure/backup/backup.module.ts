import { Module } from '@nestjs/common';
import { DatabaseBackupProcessor } from './database-backup.processor';

@Module({
  providers: [DatabaseBackupProcessor],
  exports: [DatabaseBackupProcessor],
})
export class BackupModule {}
