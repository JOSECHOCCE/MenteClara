import { randomUUID, timingSafeEqual } from 'node:crypto';
import { Readable } from 'node:stream';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { BackupStatus, BackupTrigger } from '@prisma/client';
import { CRYPTO_PORT, CryptoPort } from '../../core/ports/crypto.port';
import { QUEUE_NAMES, QUEUE_PORT, QueuePort } from '../../core/ports/queue.port';
import { STORAGE_PORT, STORAGE_PREFIXES, StoragePort } from '../../core/ports/storage.port';
import { PrismaService } from '../database/prisma.service';

export interface LogicalBackupSnapshot {
  format: 'menteclara-pg-logical-v1';
  createdAt: string;
  tables: Record<string, Record<string, unknown>[]>;
  rowCounts: Record<string, number>;
}

export interface BackupExecutionResult {
  recordId: string;
  storageKey: string;
  checksumSha256: string;
  sizeBytes: number;
  encryptionKeyVersion: number;
  durationMs: number;
}

export interface BackupVerificationResult {
  storageKey: string;
  checksumSha256: string;
  verified: true;
  snapshot: LogicalBackupSnapshot;
}

export interface BackupJobPayload {
  triggeredBy: BackupTrigger;
  requestedBy?: string;
}

const DAILY_CRON_PATTERN = '0 3 * * *';
const CRON_TIMEZONE = 'America/Lima';
const DEFAULT_RETENTION_DAYS = 30;
const GZIP_LEVEL = 6;
const SHA256_HEX_PATTERN = /^[0-9a-fA-F]{64}$/;
const SAFE_TABLE_NAME_PATTERN = /^[a-z0-9_]+$/;

async function readStreamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
  }
  return Buffer.concat(chunks);
}

function buildBackupStorageKey(now: Date, trigger: BackupTrigger): string {
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const suffix = randomUUID().slice(0, 8);
  return `${STORAGE_PREFIXES.PRIVATE_BACKUPS}/postgres/${yyyy}/${mm}/${dd}/backup-${stamp}-${trigger.toLowerCase()}-${suffix}.json.gz.enc`;
}

/**
 * Procesador de respaldos automatizados 3-2-1 sobre la cola `ops.backup`:
 * exportación transaccional consistente en PostgreSQL -> gzip (nivel 6) -> cifrado `AES-256-GCM`
 * -> SHA-256 -> S3/R2 privado -> bitácora `backup_records` -> retención 30 días y restauración verificada.
 */
@Injectable()
export class DatabaseBackupProcessor implements OnModuleInit {
  private workerStarted = false;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CRYPTO_PORT) private readonly crypto: CryptoPort,
    @Inject(STORAGE_PORT) private readonly storage: StoragePort,
    @Inject(QUEUE_PORT) private readonly queue: QueuePort,
  ) {}

  async onModuleInit(): Promise<void> {
    if (process.env['ENABLE_QUEUE_WORKERS'] === 'true') {
      await this.startWorker();
    }
  }

  async startWorker(): Promise<void> {
    if (this.workerStarted) {
      return;
    }
    await this.queue.registerWorker<BackupJobPayload>(QUEUE_NAMES.OPS_BACKUP, async (job) => {
      const trigger = job.data?.triggeredBy ?? BackupTrigger.CRON;
      return this.runBackupCycle(trigger);
    });
    this.workerStarted = true;
  }

  async enqueueManualBackup(requestedBy?: string): Promise<{ jobId: string }> {
    return this.queue.enqueue<BackupJobPayload>(
      QUEUE_NAMES.OPS_BACKUP,
      {
        triggeredBy: BackupTrigger.MANUAL_ADMIN,
        requestedBy,
      },
      {
        jobId: `backup-manual-${Date.now()}-${randomUUID().slice(0, 6)}`,
      },
    );
  }

  async scheduleDailyBackup(): Promise<{
    jobId: string;
    cronPattern: string;
    timezone: string;
  }> {
    const { jobId } = await this.queue.enqueue<BackupJobPayload>(
      QUEUE_NAMES.OPS_BACKUP,
      { triggeredBy: BackupTrigger.CRON },
      {
        jobId: 'ops-backup-daily-0300',
        repeat: {
          pattern: DAILY_CRON_PATTERN,
          tz: CRON_TIMEZONE,
        },
      },
    );
    return {
      jobId,
      cronPattern: DAILY_CRON_PATTERN,
      timezone: CRON_TIMEZONE,
    };
  }

  async runBackupCycle(
    trigger: BackupTrigger = BackupTrigger.CRON,
    now = new Date(),
  ): Promise<BackupExecutionResult> {
    const startedAt = Date.now();
    const storageKey = buildBackupStorageKey(now, trigger);

    try {
      const snapshot = await this.exportConsistentSnapshot(now);
      const serialized = JSON.stringify(snapshot, (_key, value: unknown) =>
        typeof value === 'bigint' ? value.toString() : value,
      );
      const compressed = gzipSync(Buffer.from(serialized, 'utf8'), { level: GZIP_LEVEL });
      const sealed = await this.crypto.encryptBackupPayload(compressed);

      await this.storage.uploadPrivateObject({
        key: storageKey,
        body: sealed.encryptedBuffer,
        contentType: 'application/octet-stream',
        metadata: {
          checksumsha256: sealed.checksumSha256,
          keyversion: String(sealed.keyVersion),
          trigger,
        },
      });

      const durationMs = Math.max(1, Date.now() - startedAt);
      const record = await this.prisma.backupRecord.create({
        data: {
          triggeredBy: trigger,
          storageKey,
          sizeBytes: BigInt(sealed.encryptedBuffer.byteLength),
          checksumSha256: sealed.checksumSha256,
          encryptionKeyVersion: sealed.keyVersion,
          status: BackupStatus.COMPLETED,
          durationMs,
        },
      });

      await this.applyRetentionPolicy(DEFAULT_RETENTION_DAYS, now);

      return {
        recordId: record.id,
        storageKey,
        checksumSha256: sealed.checksumSha256,
        sizeBytes: sealed.encryptedBuffer.byteLength,
        encryptionKeyVersion: sealed.keyVersion,
        durationMs,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error desconocido en backup 3-2-1';
      await this.prisma.backupRecord
        .create({
          data: {
            triggeredBy: trigger,
            storageKey,
            sizeBytes: BigInt(0),
            checksumSha256: '0'.repeat(64),
            encryptionKeyVersion: this.crypto.getActiveBackupKeyVersion(),
            status: BackupStatus.FAILED,
            durationMs: Math.max(1, Date.now() - startedAt),
            errorMessage: message,
          },
        })
        .catch(() => undefined);
      throw error;
    }
  }

  async verifyAndDecryptBackup(
    storageKey: string,
    expectedChecksumSha256?: string,
  ): Promise<BackupVerificationResult> {
    const existingRecord = await this.prisma.backupRecord.findUnique({
      where: { storageKey },
    });
    const expected = expectedChecksumSha256 ?? existingRecord?.checksumSha256;
    if (!expected || !SHA256_HEX_PATTERN.test(expected)) {
      throw new Error(`Checksum SHA-256 esperado inválido o ausente para "${storageKey}".`);
    }

    const streamResult = await this.storage.getPrivateObjectStream(storageKey);
    const downloadedBuffer = await readStreamToBuffer(streamResult.stream);
    const actualChecksum = this.crypto.sha256Hex(downloadedBuffer);

    const checksumMatches = timingSafeEqual(
      Buffer.from(actualChecksum, 'hex'),
      Buffer.from(expected.toLowerCase(), 'hex'),
    );
    if (!checksumMatches) {
      throw new Error(
        `Integridad comprometida: SHA-256 mismatch en "${storageKey}" (esperado ${expected}, obtenido ${actualChecksum}).`,
      );
    }

    const compressedBuffer = await this.crypto.decryptBackupPayload(downloadedBuffer);
    const jsonText = gunzipSync(compressedBuffer).toString('utf8');
    const parsed = JSON.parse(jsonText) as Partial<LogicalBackupSnapshot>;

    if (parsed.format !== 'menteclara-pg-logical-v1' || !parsed.tables) {
      throw new Error(`Formato de snapshot lógico inválido al verificar "${storageKey}".`);
    }

    if (existingRecord) {
      await this.prisma.backupRecord.update({
        where: { id: existingRecord.id },
        data: { status: BackupStatus.VERIFIED },
      });
    }

    return {
      storageKey,
      checksumSha256: actualChecksum,
      verified: true,
      snapshot: parsed as LogicalBackupSnapshot,
    };
  }

  async applyRetentionPolicy(
    retentionDays = DEFAULT_RETENTION_DAYS,
    now = new Date(),
  ): Promise<string[]> {
    const cutoffDate = new Date(now.getTime() - retentionDays * 86_400_000);
    const deletedKeys = new Set<string>();

    const expiredRecords = await this.prisma.backupRecord.findMany({
      where: {
        createdAt: { lt: cutoffDate },
      },
      select: { id: true, storageKey: true },
    });

    for (const record of expiredRecords) {
      await this.storage.deleteObject(record.storageKey);
      deletedKeys.add(record.storageKey);
    }

    if (expiredRecords.length > 0) {
      await this.prisma.backupRecord.deleteMany({
        where: {
          id: { in: expiredRecords.map((r) => r.id) },
        },
      });
    }

    const remoteObjects = await this.storage.listPrivateObjects(
      `${STORAGE_PREFIXES.PRIVATE_BACKUPS}/postgres/`,
    );
    for (const obj of remoteObjects) {
      if (obj.lastModified && obj.lastModified < cutoffDate && !deletedKeys.has(obj.key)) {
        await this.storage.deleteObject(obj.key);
        deletedKeys.add(obj.key);
      }
    }

    return [...deletedKeys];
  }

  private async exportConsistentSnapshot(now: Date): Promise<LogicalBackupSnapshot> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');

        const tableList = await tx.$queryRaw<Array<{ tablename: string }>>`
          SELECT tablename
          FROM pg_tables
          WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
          ORDER BY tablename ASC
        `;

        const tables: Record<string, Record<string, unknown>[]> = {};
        const rowCounts: Record<string, number> = {};

        for (const { tablename } of tableList) {
          if (!SAFE_TABLE_NAME_PATTERN.test(tablename)) {
            throw new Error(`Nombre de tabla no permitido en snapshot: "${tablename}".`);
          }
          const rows = await tx.$queryRawUnsafe<Array<{ row_data: Record<string, unknown> }>>(
            `SELECT row_to_json(t) AS row_data FROM "public"."${tablename}" t`,
          );
          const extracted = rows.map((entry) => entry.row_data);
          tables[tablename] = extracted;
          rowCounts[tablename] = extracted.length;
        }

        return {
          format: 'menteclara-pg-logical-v1',
          createdAt: now.toISOString(),
          tables,
          rowCounts,
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
}
