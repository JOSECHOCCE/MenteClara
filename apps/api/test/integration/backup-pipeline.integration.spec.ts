import 'reflect-metadata';
import { createHash, randomUUID } from 'node:crypto';
import http from 'node:http';
import { Test } from '@nestjs/testing';
import { BackupStatus, BackupTrigger, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../../src/app.module';
import { CRYPTO_PORT, CryptoPort } from '../../src/core/ports/crypto.port';
import { QUEUE_NAMES } from '../../src/core/ports/queue.port';
import { DatabaseBackupProcessor } from '../../src/infrastructure/backup/database-backup.processor';
import { Aes256GcmCryptoAdapter } from '../../src/infrastructure/crypto/aes256gcm-crypto.adapter';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';
import { BullMqQueueAdapter } from '../../src/infrastructure/queue/bullmq-queue.adapter';
import { S3StorageAdapter } from '../../src/infrastructure/storage/s3-storage.adapter';

const DEFAULT_DOCKER_DB_URL =
  'postgresql://menteclara:menteclara_dev_password@127.0.0.1:5433/menteclara_db?schema=public';
const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';

function resolveIsolatedTestDatabaseUrl(): string {
  const candidate = process.env['TEST_DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
  const parsed = new URL(candidate);
  if (parsed.port === '5432' && process.env['ALLOW_NATIVE_5432_TESTS'] !== 'true') {
    throw new Error(
      'Seguridad: backup integration test bloquea puerto 5432 para no tocar PostgreSQL nativo.',
    );
  }
  return candidate;
}

async function waitUntil(predicate: () => Promise<boolean>, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 80));
  }
  throw new Error(`Condition not met within ${timeoutMs}ms`);
}

interface StoredS3Object {
  body: Buffer;
  contentType: string;
  etag: string;
  lastModified: Date;
  metadata: Record<string, string>;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

class EphemeralBackupS3Server {
  readonly objects = new Map<string, StoredS3Object>();
  private server: http.Server | null = null;
  private endpointUrl = '';

  constructor(private readonly bucket: string) {}

  get endpoint(): string {
    return this.endpointUrl;
  }

  async start(): Promise<void> {
    this.server = http.createServer((req, res) => {
      void this.handleRequest(req, res);
    });
    await new Promise<void>((resolve) => {
      this.server?.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = this.server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to start backup S3 server');
    }
    this.endpointUrl = `http://127.0.0.1:${addr.port}`;
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => {
      this.server?.close(() => resolve());
    });
    this.server = null;
  }

  reset(): void {
    this.objects.clear();
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const parsedUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
    const segments = parsedUrl.pathname.replace(/^\/+/, '').split('/');
    const reqBucket = decodeURIComponent(segments[0] ?? '');
    const key = segments.slice(1).map(decodeURIComponent).join('/');

    if (reqBucket !== this.bucket) {
      res.writeHead(404, { 'content-type': 'application/xml' });
      res.end('<Error><Code>NoSuchBucket</Code></Error>');
      return;
    }

    if (req.method === 'GET' && key === '' && parsedUrl.searchParams.get('list-type') === '2') {
      const prefix = parsedUrl.searchParams.get('prefix') ?? '';
      const matching = [...this.objects.entries()]
        .filter(([k]) => k.startsWith(prefix))
        .sort(([a], [b]) => a.localeCompare(b));

      const contents = matching
        .map(
          ([k, obj]) => `<Contents>
  <Key>${escapeXml(k)}</Key>
  <LastModified>${obj.lastModified.toISOString()}</LastModified>
  <ETag>${escapeXml(obj.etag)}</ETag>
  <Size>${obj.body.byteLength}</Size>
</Contents>`,
        )
        .join('');

      res.writeHead(200, { 'content-type': 'application/xml' });
      res.end(`<?xml version="1.0" encoding="UTF-8"?>
<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
  <Name>${escapeXml(reqBucket)}</Name>
  <Prefix>${escapeXml(prefix)}</Prefix>
  <KeyCount>${matching.length}</KeyCount>
  <MaxKeys>1000</MaxKeys>
  <IsTruncated>false</IsTruncated>
  ${contents}
</ListBucketResult>`);
      return;
    }

    if (req.method === 'PUT' && key.length > 0) {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
      }
      const body = Buffer.concat(chunks);
      const etag = `"${createHash('md5').update(body).digest('hex')}"`;
      const metadata: Record<string, string> = {};
      for (const [h, v] of Object.entries(req.headers)) {
        if (h.startsWith('x-amz-meta-') && typeof v === 'string') {
          metadata[h.slice('x-amz-meta-'.length)] = v;
        }
      }
      this.objects.set(key, {
        body,
        contentType:
          typeof req.headers['content-type'] === 'string'
            ? req.headers['content-type']
            : 'application/octet-stream',
        etag,
        lastModified: new Date(),
        metadata,
      });
      res.writeHead(200, { ETag: etag });
      res.end();
      return;
    }

    if (req.method === 'GET' && key.length > 0) {
      const obj = this.objects.get(key);
      if (!obj) {
        res.writeHead(404, { 'content-type': 'application/xml' });
        res.end(`<Error><Code>NoSuchKey</Code><Key>${escapeXml(key)}</Key></Error>`);
        return;
      }
      const headers: Record<string, string | number> = {
        'content-type': obj.contentType,
        'content-length': obj.body.byteLength,
        etag: obj.etag,
        'last-modified': obj.lastModified.toUTCString(),
      };
      for (const [mk, mv] of Object.entries(obj.metadata)) {
        headers[`x-amz-meta-${mk}`] = mv;
      }
      res.writeHead(200, headers);
      res.end(obj.body);
      return;
    }

    if (req.method === 'DELETE' && key.length > 0) {
      this.objects.delete(key);
      res.writeHead(204);
      res.end();
      return;
    }

    res.writeHead(400);
    res.end();
  }
}

describe('MC-INF-004 3-2-1 Encrypted Backup Pipeline (Postgres 16 + BullMQ Redis 7 + S3 HTTP)', () => {
  const bucket = 'menteclara-backups-test';
  const s3Server = new EphemeralBackupS3Server(bucket);
  const queuePrefix = `mcbackup-${randomUUID().slice(0, 8)}`;
  let prisma: PrismaService;
  let queue: BullMqQueueAdapter;
  let storage: S3StorageAdapter;
  let cryptoAdapter: Aes256GcmCryptoAdapter;
  let processor: DatabaseBackupProcessor;
  const createdUserEmails: string[] = [];
  const createdBackupIds: string[] = [];

  beforeAll(async () => {
    await s3Server.start();
    const databaseUrl = resolveIsolatedTestDatabaseUrl();
    prisma = new PrismaService(databaseUrl);
    await prisma.$connect();

    queue = new BullMqQueueAdapter({
      redisUrl: REDIS_URL,
      prefix: queuePrefix,
      processRole: 'all',
    });

    storage = new S3StorageAdapter({
      endpoint: s3Server.endpoint,
      region: 'auto',
      bucket,
      accessKeyId: 'test-backup-ak',
      secretAccessKey: 'test-backup-sk',
      forcePathStyle: true,
    });

    cryptoAdapter = new Aes256GcmCryptoAdapter({
      activeKeyVersion: 1,
      kekKeys: {
        1: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      },
      backupActiveKeyVersion: 1,
      backupKeys: {
        1: 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
      },
      auditHmacSecret: 'integration-audit-hmac-secret-32b',
      shortCodeHmacSecret: 'integration-short-hmac-secret-32b',
    });

    processor = new DatabaseBackupProcessor(prisma, cryptoAdapter, storage, queue);
    await processor.startWorker();
  }, 20_000);

  beforeEach(() => {
    s3Server.reset();
  });

  afterAll(async () => {
    if (createdBackupIds.length > 0) {
      await prisma.backupRecord.deleteMany({ where: { id: { in: createdBackupIds } } });
    }
    if (createdUserEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: createdUserEmails } } });
    }
    await queue?.obliterateAllForTest();
    await queue?.onModuleDestroy();
    await storage?.onModuleDestroy();
    await prisma?.$disconnect();
    await s3Server.stop();
  });

  it('populates real Postgres data, runs ops.backup job, verifies SHA-256 + decrypts & validates integrity', async () => {
    const markerEmail = `mc-inf-004-${randomUUID().slice(0, 8)}@menteclara.local`;
    createdUserEmails.push(markerEmail);

    const isSchool = await prisma.school.findUniqueOrThrow({ where: { code: 'IS' } });
    const passwordHash = await cryptoAdapter.hashPassword('BackupVerify#2026');
    const createdUser = await prisma.user.create({
      data: {
        email: markerEmail,
        passwordHash,
        role: UserRole.STUDENT,
        displayAlias: 'Estudiante Prueba Backup 3-2-1',
        schoolId: isSchool.id,
        academicCycle: 7,
        status: 'ACTIVE',
      },
    });

    const beforeIds = new Set(
      (await prisma.backupRecord.findMany({ select: { id: true } })).map((r) => r.id),
    );

    const { jobId } = await processor.enqueueManualBackup('ops-admin-test');
    expect(jobId).toBeTruthy();

    let createdRecordId: string | undefined;
    await waitUntil(async () => {
      const records = await prisma.backupRecord.findMany({
        orderBy: { createdAt: 'desc' },
      });
      const match = records.find((r) => !beforeIds.has(r.id));
      if (match && match.status === BackupStatus.COMPLETED) {
        createdRecordId = match.id;
        return true;
      }
      return false;
    });

    expect(createdRecordId).toBeDefined();
    createdBackupIds.push(createdRecordId as string);

    const backupRecord = await prisma.backupRecord.findUniqueOrThrow({
      where: { id: createdRecordId as string },
    });
    expect(backupRecord.triggeredBy).toBe(BackupTrigger.MANUAL_ADMIN);
    expect(backupRecord.storageKey).toMatch(
      /^private\/backups\/postgres\/\d{4}\/\d{2}\/\d{2}\/backup-.*\.json\.gz\.enc$/,
    );
    expect(backupRecord.encryptionKeyVersion).toBe(1);
    expect(Number(backupRecord.sizeBytes)).toBeGreaterThan(0);

    const storedInS3 = s3Server.objects.get(backupRecord.storageKey);
    expect(storedInS3).toBeDefined();
    expect(storedInS3?.body.subarray(0, 4).toString('ascii')).toBe('MCBK');

    // Simula corrupción en tránsito o en bucket: debe rechazar por SHA-256
    const originalBody = Buffer.from(storedInS3!.body);
    const corruptedBody = Buffer.from(originalBody);
    corruptedBody[corruptedBody.byteLength - 1] =
      (corruptedBody[corruptedBody.byteLength - 1] ?? 0) ^ 0xff;
    storedInS3!.body = corruptedBody;

    await expect(
      processor.verifyAndDecryptBackup(backupRecord.storageKey, backupRecord.checksumSha256),
    ).rejects.toThrow(/SHA-256/i);

    // Restaura bytes válidos y verifica flujo inverso completo
    storedInS3!.body = originalBody;
    const verification = await processor.verifyAndDecryptBackup(
      backupRecord.storageKey,
      backupRecord.checksumSha256,
    );

    expect(verification.verified).toBe(true);
    expect(verification.checksumSha256).toBe(backupRecord.checksumSha256);
    expect(verification.snapshot.format).toBe('menteclara-pg-logical-v1');

    const backedUpFaculties = verification.snapshot.tables['faculties'] ?? [];
    expect(backedUpFaculties.length).toBe(9);

    const backedUpUsers = verification.snapshot.tables['users'] ?? [];
    const matchingUserRow = backedUpUsers.find((row) => row['id'] === createdUser.id);
    expect(matchingUserRow).toBeDefined();
    expect(matchingUserRow?.['email']).toBe(markerEmail);

    const updatedRecord = await prisma.backupRecord.findUniqueOrThrow({
      where: { id: backupRecord.id },
    });
    expect(updatedRecord.status).toBe(BackupStatus.VERIFIED);
  }, 20_000);

  it('enforces 30-day retention policy deleting expired objects while keeping recent backups', async () => {
    const expiredKey = 'private/backups/postgres/2026/01/01/backup-old-test.json.gz.enc';
    const freshKey = 'private/backups/postgres/2026/12/03/backup-recent-test.json.gz.enc';

    await storage.uploadPrivateObject({
      key: expiredKey,
      body: Buffer.from('OLD-ENCRYPTED-ARCHIVE'),
      contentType: 'application/octet-stream',
    });
    await storage.uploadPrivateObject({
      key: freshKey,
      body: Buffer.from('RECENT-ENCRYPTED-ARCHIVE'),
      contentType: 'application/octet-stream',
    });

    const now = new Date('2026-12-05T08:00:00.000Z');
    const thirtyFiveDaysAgo = new Date(now.getTime() - 35 * 86_400_000);
    const twoDaysAgo = new Date(now.getTime() - 2 * 86_400_000);

    const expiredRow = await prisma.backupRecord.create({
      data: {
        triggeredBy: BackupTrigger.CRON,
        storageKey: expiredKey,
        sizeBytes: BigInt(21),
        checksumSha256: 'a'.repeat(64),
        encryptionKeyVersion: 1,
        status: BackupStatus.COMPLETED,
        durationMs: 50,
        createdAt: thirtyFiveDaysAgo,
      },
    });
    const freshRow = await prisma.backupRecord.create({
      data: {
        triggeredBy: BackupTrigger.CRON,
        storageKey: freshKey,
        sizeBytes: BigInt(24),
        checksumSha256: 'b'.repeat(64),
        encryptionKeyVersion: 1,
        status: BackupStatus.COMPLETED,
        durationMs: 45,
        createdAt: twoDaysAgo,
      },
    });
    createdBackupIds.push(expiredRow.id, freshRow.id);

    const deletedKeys = await processor.applyRetentionPolicy(30, now);
    expect(deletedKeys).toContain(expiredKey);
    expect(deletedKeys).not.toContain(freshKey);

    expect(s3Server.objects.has(expiredKey)).toBe(false);
    expect(s3Server.objects.has(freshKey)).toBe(true);
    expect(await prisma.backupRecord.findUnique({ where: { id: expiredRow.id } })).toBeNull();
    expect(await prisma.backupRecord.findUnique({ where: { id: freshRow.id } })).not.toBeNull();
  });

  it('registers daily 03:00 America/Lima cron schedule on ops.backup queue', async () => {
    const scheduled = await processor.scheduleDailyBackup();
    expect(scheduled.cronPattern).toBe('0 3 * * *');
    expect(scheduled.timezone).toBe('America/Lima');
    expect(scheduled.jobId).toBeTruthy();

    const health = await queue.getQueuesHealth();
    const opsMetrics = health.queues.find((q) => q.queueName === QUEUE_NAMES.OPS_BACKUP);
    expect(opsMetrics).toBeDefined();
    expect(opsMetrics?.delayed).toBeGreaterThanOrEqual(1);
  });

  it('wires CRYPTO_PORT and DatabaseBackupProcessor via AppModule DI cleanly', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await moduleRef.init();

    const injectedCrypto = moduleRef.get<CryptoPort>(CRYPTO_PORT);
    const injectedProcessor = moduleRef.get<DatabaseBackupProcessor>(DatabaseBackupProcessor);
    expect(injectedCrypto).toBeDefined();
    expect(injectedProcessor).toBeDefined();

    await moduleRef.close();
  });
});
