import { Global, Module } from '@nestjs/common';
import { STORAGE_PORT } from '../../core/ports/storage.port';
import { S3_STORAGE_OPTIONS, S3StorageAdapter } from './s3-storage.adapter';

@Global()
@Module({
  providers: [
    {
      provide: S3_STORAGE_OPTIONS,
      useFactory: () => ({
        endpoint: process.env['S3_ENDPOINT'],
        region: process.env['S3_REGION'] ?? 'auto',
        bucket: process.env['S3_BUCKET'],
        accessKeyId: process.env['S3_ACCESS_KEY_ID'],
        secretAccessKey: process.env['S3_SECRET_ACCESS_KEY'],
        publicCdnUrl: process.env['S3_PUBLIC_CDN_URL'],
        forcePathStyle: process.env['S3_FORCE_PATH_STYLE']?.trim().toLowerCase() === 'true',
      }),
    },
    S3StorageAdapter,
    {
      provide: STORAGE_PORT,
      useExisting: S3StorageAdapter,
    },
  ],
  exports: [STORAGE_PORT, S3StorageAdapter],
})
export class StorageModule {}
