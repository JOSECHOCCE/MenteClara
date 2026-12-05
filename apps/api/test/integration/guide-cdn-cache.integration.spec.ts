import 'reflect-metadata';
import { createHash, randomUUID } from 'node:crypto';
import http from 'node:http';
import {
  ErrorEnvelopeSchema,
  PublicFacultiesResponseSchema,
  PublicGuideStatusResponseSchema,
  PublicGuideStepsResponseSchema,
  UploadGuideImageResponseSchema,
} from '@campusmente/contracts';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { ServiceStatus, WellnessGuideStep } from '@prisma/client';
import Redis from 'ioredis';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureAppMiddleware } from '../../src/app.factory';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';

const DEFAULT_DOCKER_DB_URL =
  'postgresql://menteclara:menteclara_dev_password@127.0.0.1:5433/menteclara_db?schema=public';
const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';

const PNG_1X1 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

function assertSafeDockerDatabaseUrl(): void {
  const candidate = process.env['DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
  const parsed = new URL(candidate);
  if (parsed.port === '5432' && process.env['ALLOW_NATIVE_5432_TESTS'] !== 'true') {
    throw new Error(
      'Seguridad: guide-cdn-cache.integration.spec bloquea puerto 5432 para no alterar PostgreSQL nativo.',
    );
  }
}

class EphemeralGuideS3Server {
  readonly uploadedKeys: Array<{ key: string; cacheControl?: string; contentType?: string }> = [];
  private server: http.Server | null = null;
  endpointUrl = '';

  constructor(private readonly bucket: string) {}

  async start(): Promise<void> {
    this.server = http.createServer((req, res) => {
      void this.handleRequest(req, res);
    });

    await new Promise<void>((resolve) => {
      this.server?.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = this.server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('No se pudo enlazar el servidor HTTP S3 efímero.');
    }
    this.endpointUrl = `http://127.0.0.1:${addr.port}`;
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const parsed = new URL(req.url ?? '/', 'http://127.0.0.1');
    const segments = parsed.pathname.replace(/^\/+/, '').split('/');
    const bucket = decodeURIComponent(segments[0] ?? '');
    const key = segments.slice(1).map(decodeURIComponent).join('/');
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
    }
    const body = Buffer.concat(chunks);

    if (bucket !== this.bucket) {
      res.writeHead(404);
      res.end('NoSuchBucket');
      return;
    }
    if (req.method === 'PUT' && key) {
      this.uploadedKeys.push({
        key,
        cacheControl:
          typeof req.headers['cache-control'] === 'string'
            ? req.headers['cache-control']
            : undefined,
        contentType:
          typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : undefined,
      });
      const etag = `"${createHash('md5').update(body).digest('hex')}"`;
      res.writeHead(200, { ETag: etag });
      res.end();
      return;
    }
    res.writeHead(204);
    res.end();
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => {
      this.server?.close(() => resolve());
    });
    this.server = null;
  }
}

function mergeCookies(
  existing: string[],
  setCookieHeader: string[] | string | undefined,
): string[] {
  if (!setCookieHeader) return existing;
  const incoming = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  const jar = new Map<string, string>();
  for (const raw of [...existing, ...incoming]) {
    const pair = raw.split(';')[0]?.trim();
    if (!pair) continue;
    const eqIndex = pair.indexOf('=');
    if (eqIndex > 0) {
      jar.set(pair.slice(0, eqIndex), pair);
    }
  }
  return [...jar.values()];
}

async function fetchCsrf(
  httpServer: Parameters<typeof request>[0],
  cookies: string[] = [],
): Promise<{ csrfToken: string; cookies: string[] }> {
  const req = request(httpServer).get('/api/v1/auth/csrf');
  if (cookies.length > 0) {
    req.set('Cookie', cookies.join('; '));
  }
  const res = await req.expect(200);
  const body = res.body as { csrfToken?: string };
  expect(body.csrfToken).toBeTruthy();
  return {
    csrfToken: body.csrfToken as string,
    cookies: mergeCookies(cookies, res.headers['set-cookie']),
  };
}

describe('MC-IDN-003 Visual Wellness Guide (Redis Cache-Aside, S3/CDN Upload & Invalidations)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: Redis;
  let s3Server: EphemeralGuideS3Server;
  let originalStatusSnapshot: ServiceStatus | null = null;
  let originalStepsSnapshot: WellnessGuideStep[] = [];
  const createdEmails: string[] = [];
  const testRunId = randomUUID().slice(0, 8);
  const savedEnv: Record<string, string | undefined> = {};

  beforeAll(async () => {
    assertSafeDockerDatabaseUrl();
    s3Server = new EphemeralGuideS3Server('menteclara-guide-test');
    await s3Server.start();

    for (const key of [
      'S3_ENDPOINT',
      'S3_REGION',
      'S3_BUCKET',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
      'S3_PUBLIC_CDN_URL',
      'S3_FORCE_PATH_STYLE',
    ]) {
      savedEnv[key] = process.env[key];
    }

    process.env['DATABASE_URL'] = process.env['DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
    process.env['REDIS_URL'] = REDIS_URL;
    process.env['AUDIT_HMAC_SECRET'] =
      process.env['AUDIT_HMAC_SECRET'] ?? 'mc-test-audit-hmac-secret-32-bytes!';
    process.env['SHORT_CODE_HMAC_SECRET'] =
      process.env['SHORT_CODE_HMAC_SECRET'] ?? 'mc-test-short-code-hmac-secret-32b!';
    process.env['S3_ENDPOINT'] = s3Server.endpointUrl;
    process.env['S3_REGION'] = 'us-east-1';
    process.env['S3_BUCKET'] = 'menteclara-guide-test';
    process.env['S3_ACCESS_KEY_ID'] = 'test-access-key';
    process.env['S3_SECRET_ACCESS_KEY'] = 'test-secret-key';
    process.env['S3_PUBLIC_CDN_URL'] = 'https://cdn.example.invalid';
    process.env['S3_FORCE_PATH_STYLE'] = 'true';

    redis = new Redis(REDIS_URL);
    await redis.ping();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureAppMiddleware(app);
    await app.init();

    prisma = moduleRef.get<PrismaService>(PrismaService);
    originalStatusSnapshot = await prisma.serviceStatus.findUnique({ where: { id: 1 } });
    originalStepsSnapshot = await prisma.wellnessGuideStep.findMany({
      orderBy: { stepNumber: 'asc' },
    });
  }, 20_000);

  afterAll(async () => {
    if (prisma) {
      if (originalStatusSnapshot) {
        await prisma.serviceStatus.upsert({
          where: { id: 1 },
          update: {
            isOpenToday: originalStatusSnapshot.isOpenToday,
            attentionHours: originalStatusSnapshot.attentionHours,
            locationName: originalStatusSnapshot.locationName,
            locationReference: originalStatusSnapshot.locationReference,
            announcementBanner: originalStatusSnapshot.announcementBanner,
            emergencyPhoneUnsch: originalStatusSnapshot.emergencyPhoneUnsch,
            updatedById: originalStatusSnapshot.updatedById,
          },
          create: {
            id: 1,
            isOpenToday: originalStatusSnapshot.isOpenToday,
            attentionHours: originalStatusSnapshot.attentionHours,
            locationName: originalStatusSnapshot.locationName,
            locationReference: originalStatusSnapshot.locationReference,
            announcementBanner: originalStatusSnapshot.announcementBanner,
            emergencyPhoneUnsch: originalStatusSnapshot.emergencyPhoneUnsch,
            updatedById: originalStatusSnapshot.updatedById,
          },
        });
      }

      await prisma.$transaction(async (tx) => {
        await tx.wellnessGuideStep.deleteMany();
        for (const step of originalStepsSnapshot) {
          await tx.wellnessGuideStep.create({
            data: {
              id: step.id,
              stepNumber: step.stepNumber,
              slug: step.slug,
              title: step.title,
              summary: step.summary,
              instructionsMd: step.instructionsMd,
              imageKey: step.imageKey,
              imageCdnUrl: step.imageCdnUrl,
              locationHint: step.locationHint,
              requiredDocuments: step.requiredDocuments as string[],
              isPublished: step.isPublished,
              updatedById: step.updatedById,
            },
          });
        }
      });

      if (createdEmails.length > 0) {
        await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
      }
    }

    if (redis) {
      const guideKeys = await redis.keys('mc:cache:guide:*');
      if (guideKeys.length > 0) {
        await redis.unlink(...guideKeys);
      }
      await redis.quit();
    }

    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }

    await app?.close();
    await s3Server?.stop();
  });

  it('serves public guide steps (3600s) and status (300s) from Redis Cache-Aside without login', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    await redis.unlink('mc:cache:guide:steps:v1', 'mc:cache:guide:status:v1');

    const stepsRes = await request(server).get('/api/v1/public/guide/steps').expect(200);
    const parsedSteps = PublicGuideStepsResponseSchema.parse(stepsRes.body);
    expect(parsedSteps.steps.length).toBeGreaterThanOrEqual(1);
    expect(parsedSteps.cachedTtlSeconds).toBe(3600);

    const statusRes = await request(server).get('/api/v1/public/guide/status').expect(200);
    const parsedStatus = PublicGuideStatusResponseSchema.parse(statusRes.body);
    expect(parsedStatus.locationName).toContain('UNSCH');

    expect(await redis.get('mc:cache:guide:steps:v1')).not.toBeNull();
    expect(await redis.ttl('mc:cache:guide:steps:v1')).toBeGreaterThan(3500);
    expect(await redis.get('mc:cache:guide:status:v1')).not.toBeNull();
    expect(await redis.ttl('mc:cache:guide:status:v1')).toBeGreaterThan(250);
  });

  it('blocks non-ADMIN roles on admin guide endpoints, uploads image to S3/CDN, updates steps & status, and invalidates Redis immediately', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server).put('/api/v1/admin/guide/status').send({}).expect(401);

    // Registrar STUDENT y verificar rechazo 403 INSUFFICIENT_ROLE
    const studentEmail = `est.guide.${testRunId}@menteclara.local`;
    createdEmails.push(studentEmail);
    const facultiesRes = await request(server).get('/api/v1/public/faculties').expect(200);
    const schoolId = PublicFacultiesResponseSchema.parse(facultiesRes.body)
      .faculties.flatMap((f) => f.schools)
      .find((s) => s.code === 'IS')?.id;
    const csrfReg = await fetchCsrf(server);
    const regStudentRes = await request(server)
      .post('/api/v1/auth/register')
      .set('Cookie', csrfReg.cookies.join('; '))
      .set('X-CSRF-Token', csrfReg.csrfToken)
      .send({
        email: studentEmail,
        password: 'ClaveSeguraUNSCH#2026',
        schoolId,
        academicCycle: 4,
      })
      .expect(201);
    const studentCookies = mergeCookies([], regStudentRes.headers['set-cookie']);
    const studentAuth = regStudentRes.body as { csrfToken: string };

    const studentAdminTry = await request(server)
      .put('/api/v1/admin/guide/status')
      .set('Cookie', studentCookies.join('; '))
      .set('X-CSRF-Token', studentAuth.csrfToken)
      .send({
        isOpenToday: false,
        attentionHours: 'Cerrado',
        locationName: 'UNSCH',
        locationReference: 'Pampa del Arco',
        announcementBanner: null,
        emergencyPhoneUnsch: '113',
      })
      .expect(403);
    expect(ErrorEnvelopeSchema.parse(studentAdminTry.body).errorCode).toBe('INSUFFICIENT_ROLE');

    // Login ADMIN seed
    const csrfAdmin = await fetchCsrf(server);
    const adminLoginRes = await request(server)
      .post('/api/v1/auth/login')
      .set('Cookie', csrfAdmin.cookies.join('; '))
      .set('X-CSRF-Token', csrfAdmin.csrfToken)
      .send({
        email: 'admin.unsch@menteclara.local',
        password: process.env['SEED_DEMO_PASSWORD'] ?? 'MenteClara#UNSCH2026',
      })
      .expect(200);
    const adminCookies = mergeCookies([], adminLoginRes.headers['set-cookie']);
    const adminAuth = adminLoginRes.body as { user: { id: string }; csrfToken: string };

    // Archivo falso con extensión PNG debe fallar 400 VALIDATION_ERROR
    const fakeUpload = await request(server)
      .post('/api/v1/admin/guide/upload-image')
      .set('Cookie', adminCookies.join('; '))
      .set('X-CSRF-Token', adminAuth.csrfToken)
      .attach('file', Buffer.from('MZ-not-a-real-png-executable'), {
        filename: 'fake.png',
        contentType: 'image/png',
      })
      .expect(400);
    expect(ErrorEnvelopeSchema.parse(fakeUpload.body).errorCode).toBe('VALIDATION_ERROR');

    // Subida de imagen PNG auténtica hacia S3 HTTP + verificación Cache-Control immutable
    const validUploadRes = await request(server)
      .post('/api/v1/admin/guide/upload-image')
      .set('Cookie', adminCookies.join('; '))
      .set('X-CSRF-Token', adminAuth.csrfToken)
      .attach('file', PNG_1X1, {
        filename: 'paso-ubicacion.png',
        contentType: 'image/png',
      })
      .expect(201);
    const uploaded = UploadGuideImageResponseSchema.parse(validUploadRes.body);
    expect(uploaded.imageKey.startsWith('public/guide/steps/')).toBe(true);
    expect(uploaded.imageCdnUrl).toBe(`https://cdn.example.invalid/${uploaded.imageKey}`);
    expect(uploaded.cacheControl).toBe('public, max-age=31536000, immutable');
    expect(s3Server.uploadedKeys.some((item) => item.key === uploaded.imageKey)).toBe(true);

    // Calentar caché previa
    await request(server).get('/api/v1/public/guide/status').expect(200);
    await request(server).get('/api/v1/public/guide/steps').expect(200);
    expect(await redis.get('mc:cache:guide:status:v1')).not.toBeNull();
    expect(await redis.get('mc:cache:guide:steps:v1')).not.toBeNull();

    // ADMIN actualiza estado operativo -> invalida mc:cache:guide:* y refleja cambio de inmediato
    const newBanner = `Atención especial UNSCH ${testRunId}`;
    await request(server)
      .put('/api/v1/admin/guide/status')
      .set('Cookie', adminCookies.join('; '))
      .set('X-CSRF-Token', adminAuth.csrfToken)
      .send({
        isOpenToday: false,
        attentionHours: 'Sábado especial 09:00 - 12:00',
        locationName: 'Bienestar Universitario UNSCH',
        locationReference: 'Ciudad Universitaria Pampa del Arco',
        announcementBanner: newBanner,
        emergencyPhoneUnsch: '113 (Opción 5 MINSA)',
      })
      .expect(200);
    expect(await redis.get('mc:cache:guide:status:v1')).toBeNull();

    const updatedPublicStatus = await request(server)
      .get('/api/v1/public/guide/status')
      .expect(200);
    const parsedUpdatedStatus = PublicGuideStatusResponseSchema.parse(updatedPublicStatus.body);
    expect(parsedUpdatedStatus.isOpenToday).toBe(false);
    expect(parsedUpdatedStatus.announcementBanner).toBe(newBanner);

    // ADMIN actualiza y reordena pasos (incluyendo 1 borrador no publicado) -> invalida mc:cache:guide:steps:v1
    const updatedStepTitle = `Paso actualizado ${testRunId}`;
    await request(server)
      .put('/api/v1/admin/guide/steps')
      .set('Cookie', adminCookies.join('; '))
      .set('X-CSRF-Token', adminAuth.csrfToken)
      .send({
        steps: [
          {
            stepNumber: 1,
            slug: `paso-actualizado-${testRunId}`,
            title: updatedStepTitle,
            summary: 'Dirígete al pabellón actualizado con imagen CDN.',
            instructionsMd: 'Presenta tu carné UNSCH o DNI en ventanilla.',
            imageKey: uploaded.imageKey,
            imageCdnUrl: uploaded.imageCdnUrl,
            locationHint: 'Pabellón Central UNSCH',
            requiredDocuments: ['Carné UNSCH'],
            isPublished: true,
          },
          {
            stepNumber: 2,
            slug: `paso-borrador-${testRunId}`,
            title: 'Paso en borrador interno',
            summary: 'No visible aún en endpoint público.',
            instructionsMd: 'Contenido preliminar.',
            imageKey: null,
            imageCdnUrl: null,
            locationHint: null,
            requiredDocuments: [],
            isPublished: false,
          },
        ],
      })
      .expect(200);
    expect(await redis.get('mc:cache:guide:steps:v1')).toBeNull();

    const updatedPublicSteps = await request(server).get('/api/v1/public/guide/steps').expect(200);
    const parsedUpdatedSteps = PublicGuideStepsResponseSchema.parse(updatedPublicSteps.body);
    expect(parsedUpdatedSteps.steps).toHaveLength(1);
    expect(parsedUpdatedSteps.steps[0]?.title).toBe(updatedStepTitle);
    expect(parsedUpdatedSteps.steps[0]?.imageCdnUrl).toBe(uploaded.imageCdnUrl);

    const statusAudit = await prisma.auditLog.findFirst({
      where: { actorUserId: adminAuth.user.id, action: 'GUIDE_STATUS_UPDATED' },
      orderBy: { createdAt: 'desc' },
    });
    const stepsAudit = await prisma.auditLog.findFirst({
      where: { actorUserId: adminAuth.user.id, action: 'GUIDE_STEPS_UPDATED' },
      orderBy: { createdAt: 'desc' },
    });
    const imageAudit = await prisma.auditLog.findFirst({
      where: { actorUserId: adminAuth.user.id, action: 'GUIDE_IMAGE_UPLOADED' },
      orderBy: { createdAt: 'desc' },
    });
    expect(statusAudit?.ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(stepsAudit).not.toBeNull();
    expect(imageAudit).not.toBeNull();
  }, 15_000);
});
