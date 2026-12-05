import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureAppMiddleware } from '../../src/app.factory';
import { AppModule } from '../../src/app.module';
import { CRYPTO_PORT, type CryptoPort } from '../../src/core/ports/crypto.port';
import { REDIS_CACHE_OPTIONS } from '../../src/infrastructure/cache/redis-cache.adapter';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';
import { BULLMQ_QUEUE_OPTIONS } from '../../src/infrastructure/queue/bullmq-queue.adapter';

const DEFAULT_DOCKER_DB_URL =
  'postgresql://menteclara:menteclara_dev_password@127.0.0.1:5433/menteclara_db?schema=public';
const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';

function assertSafeDockerDatabaseUrl(): void {
  const candidate = process.env['DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
  const parsed = new URL(candidate);
  if (
    (parsed.port === '5432' || parsed.port === '') &&
    process.env['ALLOW_NATIVE_5432_TESTS'] !== 'true'
  ) {
    throw new Error(
      'Seguridad: analytics-heatmap-ops.integration.spec bloquea puerto 5432 para no alterar PostgreSQL nativo.',
    );
  }
}

function extractCookies(headers: string[] | undefined): string {
  return (headers ?? []).map((c) => c.split(';')[0] ?? '').join('; ');
}

function mergeCookies(base: string, incoming: string[] | undefined): string {
  const jar = new Map<string, string>();
  for (const part of base.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) jar.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
  }
  for (const raw of incoming ?? []) {
    const pair = (raw.split(';')[0] ?? '').trim();
    const eq = pair.indexOf('=');
    if (eq > 0) jar.set(pair.slice(0, eq), pair.slice(eq + 1));
  }
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

describe('MC-DOM-004 UNSCH k-Anonymous Heatmap (k >= 10), Redis Cache, Safe CSV & Admin Ops Overview (real DB + Redis)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cryptoPort: CryptoPort;
  let redis: Redis;

  const runId = randomUUID().slice(0, 8);
  const cachePrefix = `mc:htcache:${runId}:`;
  const queuePrefix = `mc:htq:${runId}`;

  let facultySmallId = '';
  let facultyLargeId = '';
  let schoolNineId = '';
  let schoolTwelveId = '';
  const createdUserIds: string[] = [];

  let adminCookies = '';
  let adminCsrf = '';
  let studentCookies = '';
  let psyCookies = '';

  async function loginAs(email: string, password: string) {
    const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf').expect(200);
    const preCookies = extractCookies(csrfRes.headers['set-cookie'] as string[] | undefined);
    const preCsrf = (csrfRes.body as { csrfToken: string }).csrfToken;

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Cookie', preCookies)
      .set('X-CSRF-Token', preCsrf)
      .send({ email, password })
      .expect(200);

    return {
      cookies: mergeCookies(preCookies, loginRes.headers['set-cookie'] as string[] | undefined),
      csrfToken: (loginRes.body as { csrfToken: string }).csrfToken,
    };
  }

  beforeAll(async () => {
    assertSafeDockerDatabaseUrl();
    process.env['DATABASE_URL'] = process.env['DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
    process.env['REDIS_URL'] = REDIS_URL;

    redis = new Redis(REDIS_URL);
    await redis.ping();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(REDIS_CACHE_OPTIONS)
      .useValue({ redisUrl: REDIS_URL, keyPrefix: cachePrefix })
      .overrideProvider(BULLMQ_QUEUE_OPTIONS)
      .useValue({ redisUrl: REDIS_URL, prefix: queuePrefix, processRole: 'api' })
      .compile();

    app = moduleRef.createNestApplication();
    configureAppMiddleware(app);
    await app.init();

    prisma = moduleRef.get<PrismaService>(PrismaService);
    cryptoPort = moduleRef.get<CryptoPort>(CRYPTO_PORT);

    // Crear 2 facultades/escuelas aisladas para probar exactamente 9 vs 12 estudiantes evaluados
    const facSmall = await prisma.faculty.create({
      data: {
        code: `FS${runId.slice(0, 6).toUpperCase()}`,
        name: `Facultad Pequeña ${runId}`,
      },
    });
    facultySmallId = facSmall.id;

    const schNine = await prisma.school.create({
      data: {
        facultyId: facSmall.id,
        code: `S9${runId.slice(0, 6).toUpperCase()}`,
        name: `Escuela Nueve ${runId}`,
      },
    });
    schoolNineId = schNine.id;

    const facLarge = await prisma.faculty.create({
      data: {
        code: `FL${runId.slice(0, 6).toUpperCase()}`,
        name: `Facultad Grande ${runId}`,
      },
    });
    facultyLargeId = facLarge.id;

    const schTwelve = await prisma.school.create({
      data: {
        facultyId: facLarge.id,
        code: `S12${runId.slice(0, 5).toUpperCase()}`,
        name: `Escuela Doce ${runId}`,
      },
    });
    schoolTwelveId = schTwelve.id;

    const pwHash = await cryptoPort.hashPassword('ClaveSegura2026!');

    // Poblar 9 estudiantes distintos en schoolNine (debe suprimirse: 9 < 10)
    for (let i = 0; i < 9; i += 1) {
      const user = await prisma.user.create({
        data: {
          email: `mc.dom004.s9.${i}.${runId}@unsch.edu.pe`,
          passwordHash: pwHash,
          displayAlias: `Stu9-${i}`,
          role: 'STUDENT',
          status: 'ACTIVE',
          schoolId: schoolNineId,
          academicCycle: 5,
        },
      });
      createdUserIds.push(user.id);

      await prisma.screening.create({
        data: {
          userId: user.id,
          schoolIdSnapshot: schoolNineId,
          academicCycleSnapshot: 5,
          status: 'AI_COMPLETED',
          overallRiskLevel: 'HIGH',
          triggersSelected: ['EXAMS'],
          dimensionScores: {
            create: [
              {
                dimension: 'ANXIETY',
                rawScore: 15,
                maxScore: 21,
                normalizedPct: 71.43,
                severity: 'SEVERE',
                interpretationKey: 'anxiety.severe',
              },
              {
                dimension: 'MOOD',
                rawScore: 10,
                maxScore: 27,
                normalizedPct: 37.04,
                severity: 'MODERATE',
                interpretationKey: 'mood.moderate',
              },
              {
                dimension: 'ACADEMIC_BURNOUT',
                rawScore: 14,
                maxScore: 20,
                normalizedPct: 70,
                severity: 'MODERATE',
                interpretationKey: 'academic_burnout.moderate',
              },
              {
                dimension: 'SLEEP',
                rawScore: 10,
                maxScore: 16,
                normalizedPct: 62.5,
                severity: 'MODERATE',
                interpretationKey: 'sleep.moderate',
              },
              {
                dimension: 'ACUTE_RISK',
                rawScore: 0,
                maxScore: 4,
                normalizedPct: 0,
                severity: 'MINIMAL',
                interpretationKey: 'acute_risk.minimal',
              },
            ],
          },
        },
      });
    }

    // Poblar 12 estudiantes distintos en schoolTwelve (debe mostrarse: 12 >= 10)
    // Distribución: 3 MINIMAL, 3 MILD, 3 MODERATE, 3 HIGH -> 25% cada uno, 0% CRISIS
    const risks = [
      'MINIMAL',
      'MINIMAL',
      'MINIMAL',
      'MILD',
      'MILD',
      'MILD',
      'MODERATE',
      'MODERATE',
      'MODERATE',
      'HIGH',
      'HIGH',
      'HIGH',
    ] as const;

    for (let i = 0; i < 12; i += 1) {
      const user = await prisma.user.create({
        data: {
          email: `mc.dom004.s12.${i}.${runId}@unsch.edu.pe`,
          passwordHash: pwHash,
          displayAlias: `Stu12-${i}`,
          role: 'STUDENT',
          status: 'ACTIVE',
          schoolId: schoolTwelveId,
          academicCycle: 6,
        },
      });
      createdUserIds.push(user.id);

      await prisma.screening.create({
        data: {
          userId: user.id,
          schoolIdSnapshot: schoolTwelveId,
          academicCycleSnapshot: 6,
          status: 'AI_COMPLETED',
          overallRiskLevel: risks[i]!,
          triggersSelected: ['EXAMS', 'SLEEP_DEPRIVATION'],
          dimensionScores: {
            create: [
              {
                dimension: 'ANXIETY',
                rawScore: 10,
                maxScore: 21,
                normalizedPct: 50,
                severity: 'MODERATE',
                interpretationKey: 'anxiety.moderate',
              },
              {
                dimension: 'MOOD',
                rawScore: 8,
                maxScore: 27,
                normalizedPct: 30,
                severity: 'MILD',
                interpretationKey: 'mood.mild',
              },
              {
                dimension: 'ACADEMIC_BURNOUT',
                rawScore: 12,
                maxScore: 20,
                normalizedPct: 60,
                severity: 'MODERATE',
                interpretationKey: 'academic_burnout.moderate',
              },
              {
                dimension: 'SLEEP',
                rawScore: 8,
                maxScore: 16,
                normalizedPct: 50,
                severity: 'MODERATE',
                interpretationKey: 'sleep.moderate',
              },
              {
                dimension: 'ACUTE_RISK',
                rawScore: 0,
                maxScore: 4,
                normalizedPct: 0,
                severity: 'MINIMAL',
                interpretationKey: 'acute_risk.minimal',
              },
            ],
          },
        },
      });
    }

    const adminUser = await prisma.user.create({
      data: {
        email: `mc.dom004.adm.${runId}@unsch.edu.pe`,
        passwordHash: pwHash,
        displayAlias: 'Admin Analítica',
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    createdUserIds.push(adminUser.id);

    const psyUser = await prisma.user.create({
      data: {
        email: `mc.dom004.psy.${runId}@unsch.edu.pe`,
        passwordHash: pwHash,
        displayAlias: 'Psicólogo Sin Admin',
        role: 'PSYCHOLOGIST',
        status: 'ACTIVE',
      },
    });
    createdUserIds.push(psyUser.id);

    const admAuth = await loginAs(adminUser.email, 'ClaveSegura2026!');
    adminCookies = admAuth.cookies;
    adminCsrf = admAuth.csrfToken;

    const stuAuth = await loginAs(`mc.dom004.s12.0.${runId}@unsch.edu.pe`, 'ClaveSegura2026!');
    studentCookies = stuAuth.cookies;

    const psyAuth = await loginAs(psyUser.email, 'ClaveSegura2026!');
    psyCookies = psyAuth.cookies;
  }, 30_000);

  afterAll(async () => {
    if (prisma) {
      if (createdUserIds.length > 0) {
        await prisma.auditLog.deleteMany({ where: { actorUserId: { in: createdUserIds } } });
        await prisma.screening.deleteMany({ where: { userId: { in: createdUserIds } } });
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
      if (schoolNineId || schoolTwelveId) {
        await prisma.school.deleteMany({
          where: { id: { in: [schoolNineId, schoolTwelveId].filter(Boolean) } },
        });
      }
      if (facultySmallId || facultyLargeId) {
        await prisma.faculty.deleteMany({
          where: { id: { in: [facultySmallId, facultyLargeId].filter(Boolean) } },
        });
      }
    }
    await app?.close();
    if (redis) {
      for (const pattern of [`${cachePrefix}*`, `${queuePrefix}:*`]) {
        const keys = await redis.keys(pattern);
        if (keys.length > 0) await redis.unlink(...keys);
      }
      await redis.quit();
    }
  });

  it('restricts /api/v1/admin/analytics/heatmap and /admin/ops/overview strictly to ADMIN', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/heatmap?window=30d')
      .set('Cookie', studentCookies)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/heatmap.csv?window=30d')
      .set('Cookie', studentCookies)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/admin/ops/overview')
      .set('Cookie', psyCookies)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/admin/ops/backups/trigger')
      .set('Cookie', psyCookies)
      .expect(403);
  });

  it('suppresses school with 9 students (JSON, Redis cache & CSV) and serves exact percentages for school with 12 students from Redis cache', async () => {
    const firstRes = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/heatmap?window=30d')
      .set('Cookie', adminCookies)
      .expect(200);

    const report = firstRes.body as {
      kAnonymityThreshold: number;
      schools: Array<{
        schoolId: string;
        suppressed: boolean;
        uniqueStudents: number | null;
        riskDistributionPct: Record<string, number> | null;
        dimensionAverages: Record<string, number> | null;
      }>;
    };

    expect(report.kAnonymityThreshold).toBe(10);

    const nineCell = report.schools.find((s) => s.schoolId === schoolNineId)!;
    expect(nineCell.suppressed).toBe(true);
    expect(nineCell.uniqueStudents).toBeNull();
    expect(nineCell.riskDistributionPct).toBeNull();
    expect(nineCell.dimensionAverages).toBeNull();

    const twelveCell = report.schools.find((s) => s.schoolId === schoolTwelveId)!;
    expect(twelveCell.suppressed).toBe(false);
    expect(twelveCell.uniqueStudents).toBe(12);
    expect(twelveCell.riskDistributionPct).toEqual({
      MINIMAL: 25,
      MILD: 25,
      MODERATE: 25,
      HIGH: 25,
      CRISIS: 0,
    });
    expect(twelveCell.dimensionAverages).toEqual({
      ANXIETY: 50,
      MOOD: 30,
      ACADEMIC_BURNOUT: 60,
      SLEEP: 50,
      ACUTE_RISK: 0,
    });

    // Verificar clave en Redis con datos ya suprimidos antes de almacenar en caché
    const cachedRaw = await redis.get(`${cachePrefix}analytics:heatmap:v1:30d`);
    expect(cachedRaw).toBeTruthy();
    const cachedParsed = JSON.parse(cachedRaw!) as typeof report;
    expect(cachedParsed.schools.find((s) => s.schoolId === schoolNineId)?.suppressed).toBe(true);
    expect(
      cachedParsed.schools.find((s) => s.schoolId === schoolNineId)?.uniqueStudents,
    ).toBeNull();

    // Segunda consulta servida desde caché Redis
    await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/heatmap?window=30d')
      .set('Cookie', adminCookies)
      .expect(200);

    // Exportación CSV segura
    const csvRes = await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/heatmap.csv?window=30d')
      .set('Cookie', adminCookies)
      .expect(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain(`Escuela Nueve ${runId},SUPPRESSED`);
    expect(csvRes.text).toContain(`Escuela Doce ${runId},OK,12,12,25,25,25,25,0`);
  });

  it('returns consolidated telemetry on /api/v1/admin/ops/overview and triggers manual backup job on ops.backup', async () => {
    const opsRes = await request(app.getHttpServer())
      .get('/api/v1/admin/ops/overview')
      .set('Cookie', adminCookies)
      .expect(200);

    const overview = opsRes.body as {
      database: { status: string; pgvectorInstalled: boolean };
      cache: { hits: number; misses: number };
      queues: { queues: Array<{ queueName: string }> };
      aiGateway: { totalRequests: number };
      recentBackups: unknown[];
    };

    expect(overview.database.status).toBe('UP');
    expect(overview.database.pgvectorInstalled).toBe(true);
    expect(overview.cache.hits).toBeGreaterThanOrEqual(1);
    expect(overview.queues.queues.map((q) => q.queueName)).toEqual(
      expect.arrayContaining(['assessment.analyze', 'rag.index', 'ops.backup']),
    );
    expect(Array.isArray(overview.recentBackups)).toBe(true);

    // Sin token CSRF debe bloquearse con 403
    await request(app.getHttpServer())
      .post('/api/v1/admin/ops/backups/trigger')
      .set('Cookie', adminCookies)
      .expect(403);

    const triggerRes = await request(app.getHttpServer())
      .post('/api/v1/admin/ops/backups/trigger')
      .set('Cookie', adminCookies)
      .set('X-CSRF-Token', adminCsrf)
      .expect(202);
    const triggerBody = triggerRes.body as { queue: string; jobId: string };
    expect(triggerBody.queue).toBe('ops.backup');
    expect(triggerBody.jobId).toBeTruthy();

    const auditEntry = await prisma.auditLog.findFirst({
      where: {
        action: 'ADMIN_BACKUP_TRIGGERED',
        resourceId: triggerBody.jobId,
      },
    });
    expect(auditEntry).toBeTruthy();
    expect(auditEntry?.outcome).toBe('SUCCESS');
  });
});
