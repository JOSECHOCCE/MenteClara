import 'reflect-metadata';
import { createHash, randomUUID } from 'node:crypto';
import {
  ACTIVE_CONSENT_VERSION,
  AuthSessionResponseSchema,
  CurrentConsentResponseSchema,
  ErrorEnvelopeSchema,
  PublicCalmBreathingResponseSchema,
  PublicFacultiesResponseSchema,
  RevokeConsentResponseSchema,
} from '@campusmente/contracts';
import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureAppMiddleware } from '../../src/app.factory';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';
import { Roles } from '../../src/modules/identity/presentation/auth.decorators';
import { RequireActiveConsentGuard } from '../../src/modules/identity/presentation/guards/require-active-consent.guard';
import { RolesGuard } from '../../src/modules/identity/presentation/guards/roles.guard';
import { SessionGuard } from '../../src/modules/identity/presentation/guards/session.guard';

const DEFAULT_DOCKER_DB_URL =
  'postgresql://menteclara:menteclara_dev_password@127.0.0.1:5433/menteclara_db?schema=public';
const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';

function assertSafeDockerDatabaseUrl(): void {
  const candidate = process.env['DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
  const parsed = new URL(candidate);
  if (parsed.port === '5432' && process.env['ALLOW_NATIVE_5432_TESTS'] !== 'true') {
    throw new Error(
      'Seguridad: consent-calm.integration.spec bloquea puerto 5432 para no alterar PostgreSQL nativo.',
    );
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

@Controller('api/v1/_probe/consent-guarded')
@UseGuards(SessionGuard, RolesGuard, RequireActiveConsentGuard)
@Roles('STUDENT')
class ConsentProtectedProbeController {
  @Get()
  checkProtectedAccess(): { ok: true } {
    return { ok: true };
  }
}

describe('MC-IDN-002 Consent Lifecycle, RequireActiveConsentGuard & Frictionless Calm Route', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: Redis;
  const testRunId = randomUUID().slice(0, 8);
  const createdEmails: string[] = [];
  const createdCalmSessionIds: string[] = [];

  beforeAll(async () => {
    assertSafeDockerDatabaseUrl();
    process.env['DATABASE_URL'] = process.env['DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
    process.env['REDIS_URL'] = REDIS_URL;
    process.env['AUDIT_HMAC_SECRET'] =
      process.env['AUDIT_HMAC_SECRET'] ?? 'mc-test-audit-hmac-secret-32-bytes!';
    process.env['SHORT_CODE_HMAC_SECRET'] =
      process.env['SHORT_CODE_HMAC_SECRET'] ?? 'mc-test-short-code-hmac-secret-32b!';

    redis = new Redis(REDIS_URL);
    await redis.ping();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ConsentProtectedProbeController],
    }).compile();

    app = moduleRef.createNestApplication();
    configureAppMiddleware(app);
    await app.init();
    prisma = moduleRef.get<PrismaService>(PrismaService);
  }, 20_000);

  afterAll(async () => {
    if (createdCalmSessionIds.length > 0 && prisma) {
      await prisma.calmToolSession.deleteMany({
        where: { id: { in: createdCalmSessionIds } },
      });
    }
    if (createdEmails.length > 0 && prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    if (redis) {
      const rateKeys = await redis.keys('mc:rl:public_calm_breathing:*');
      if (rateKeys.length > 0) {
        await redis.unlink(...rateKeys);
      }
      await redis.quit();
    }
    await app?.close();
  });

  it('allows frictionless public /api/v1/public/calm/breathing without session and enforces 30 req/h IP limit', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const clientIp = `198.51.100.${(parseInt(testRunId.slice(0, 2), 16) % 200) + 10}`;

    const publicRes = await request(server)
      .post('/api/v1/public/calm/breathing')
      .set('X-Forwarded-For', clientIp)
      .send({
        pattern: 'BOX_4_4_4_4',
        durationSeconds: 90,
        preDistressLevel: 7,
        postDistressLevel: 3,
        completed: true,
      })
      .expect(200);

    const body = PublicCalmBreathingResponseSchema.parse(publicRes.body);
    createdCalmSessionIds.push(body.sessionId);
    expect(body.linkedToStudentSession).toBe(false);
    expect(body.pattern).toBe('BOX_4_4_4_4');

    const dbRow = await prisma.calmToolSession.findUniqueOrThrow({
      where: { id: body.sessionId },
    });
    expect(dbRow.userId).toBeNull();
    expect(dbRow.toolType).toBe('BREATHING');
    expect(dbRow.durationSeconds).toBe(90);

    const burstIp = `203.0.113.${(parseInt(testRunId.slice(2, 4), 16) % 200) + 10}`;
    for (let i = 0; i < 30; i += 1) {
      const okBurst = await request(server)
        .post('/api/v1/public/calm/breathing')
        .set('X-Forwarded-For', burstIp)
        .send({ pattern: 'RELAX_4_7_8', durationSeconds: 60 })
        .expect(200);
      createdCalmSessionIds.push(PublicCalmBreathingResponseSchema.parse(okBurst.body).sessionId);
    }

    const blockedRes = await request(server)
      .post('/api/v1/public/calm/breathing')
      .set('X-Forwarded-For', burstIp)
      .send({ pattern: 'RELAX_4_7_8', durationSeconds: 60 })
      .expect(429);
    expect(ErrorEnvelopeSchema.parse(blockedRes.body).errorCode).toBe('RATE_LIMIT_EXCEEDED');
    expect(Number(blockedRes.headers['retry-after'])).toBeGreaterThanOrEqual(1);
  });

  it('enforces 422 CONSENT_REQUIRED before accept, unlocks after accept, invalidates active ContextPass and re-blocks on revoke', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const studentEmail = `est.consent.${testRunId}@menteclara.local`;
    createdEmails.push(studentEmail);

    const facultiesRes = await request(server).get('/api/v1/public/faculties').expect(200);
    const schoolId = PublicFacultiesResponseSchema.parse(facultiesRes.body)
      .faculties.flatMap((f) => f.schools)
      .find((s) => s.code === 'IS')?.id;
    expect(schoolId).toBeTruthy();

    const csrfReg = await fetchCsrf(server);
    const regRes = await request(server)
      .post('/api/v1/auth/register')
      .set('Cookie', csrfReg.cookies.join('; '))
      .set('X-CSRF-Token', csrfReg.csrfToken)
      .send({
        email: studentEmail,
        password: 'ClaveSeguraUNSCH#2026',
        schoolId,
        academicCycle: 5,
      })
      .expect(201);
    const studentAuth = AuthSessionResponseSchema.parse(regRes.body);
    expect(studentAuth.user.hasActiveConsent).toBe(false);
    const studentCookies = mergeCookies([], regRes.headers['set-cookie']);

    // Estudiante sin consentimiento: GET /consents/current -> hasActiveConsent=false y ruta protegida -> 422
    const currentBefore = await request(server)
      .get('/api/v1/consents/current')
      .set('Cookie', studentCookies.join('; '))
      .expect(200);
    const parsedBefore = CurrentConsentResponseSchema.parse(currentBefore.body);
    expect(parsedBefore.currentVersion).toBe(ACTIVE_CONSENT_VERSION);
    expect(parsedBefore.hasActiveConsent).toBe(false);
    expect(parsedBefore.consent).toBeNull();

    const blockedBefore = await request(server)
      .get('/api/v1/_probe/consent-guarded')
      .set('Cookie', studentCookies.join('; '))
      .expect(422);
    expect(ErrorEnvelopeSchema.parse(blockedBefore.body).errorCode).toBe('CONSENT_REQUIRED');

    // Mutación sin CSRF debe fallar 403 CSRF_INVALID
    const noCsrfAccept = await request(server)
      .post('/api/v1/consents/accept')
      .set('Cookie', studentCookies.join('; '))
      .send({
        acceptedScreening: true,
        acceptedAiProcessing: true,
        acceptedAnonymizedStats: true,
      })
      .expect(403);
    expect(ErrorEnvelopeSchema.parse(noCsrfAccept.body).errorCode).toBe('CSRF_INVALID');

    // Rechazo si falta aceptación obligatoria de tamizaje orientativo -> 400 VALIDATION_ERROR
    const invalidAccept = await request(server)
      .post('/api/v1/consents/accept')
      .set('Cookie', studentCookies.join('; '))
      .set('X-CSRF-Token', studentAuth.csrfToken)
      .send({
        acceptedScreening: false,
        acceptedAiProcessing: true,
        acceptedAnonymizedStats: false,
      })
      .expect(400);
    expect(ErrorEnvelopeSchema.parse(invalidAccept.body).errorCode).toBe('VALIDATION_ERROR');

    // Aceptación válida -> 200, /auth/me hasActiveConsent=true y desbloqueo de RequireActiveConsentGuard
    const acceptRes = await request(server)
      .post('/api/v1/consents/accept')
      .set('Cookie', studentCookies.join('; '))
      .set('X-CSRF-Token', studentAuth.csrfToken)
      .send({
        acceptedScreening: true,
        acceptedAiProcessing: true,
        acceptedAnonymizedStats: false,
      })
      .expect(200);
    const acceptedState = CurrentConsentResponseSchema.parse(acceptRes.body);
    expect(acceptedState.hasActiveConsent).toBe(true);
    expect(acceptedState.consent?.version).toBe(ACTIVE_CONSENT_VERSION);
    expect(acceptedState.consent?.acceptedAnonymizedStats).toBe(false);

    const meAfterAccept = await request(server)
      .get('/api/v1/auth/me')
      .set('Cookie', studentCookies.join('; '))
      .expect(200);
    expect((meAfterAccept.body as { hasActiveConsent: boolean }).hasActiveConsent).toBe(true);

    const unlockedRes = await request(server)
      .get('/api/v1/_probe/consent-guarded')
      .set('Cookie', studentCookies.join('; '))
      .expect(200);
    expect(unlockedRes.body).toEqual({ ok: true });

    // POST /api/v1/public/calm/breathing con sesión STUDENT vincula userId en DB
    const studentCalmRes = await request(server)
      .post('/api/v1/public/calm/breathing')
      .set('Cookie', studentCookies.join('; '))
      .set('X-Forwarded-For', '198.51.100.99')
      .send({
        pattern: 'RELAX_4_7_8',
        durationSeconds: 120,
        preDistressLevel: 6,
        postDistressLevel: 2,
      })
      .expect(200);
    const studentCalm = PublicCalmBreathingResponseSchema.parse(studentCalmRes.body);
    createdCalmSessionIds.push(studentCalm.sessionId);
    expect(studentCalm.linkedToStudentSession).toBe(true);
    const storedStudentCalm = await prisma.calmToolSession.findUniqueOrThrow({
      where: { id: studentCalm.sessionId },
    });
    expect(storedStudentCalm.userId).toBe(studentAuth.user.id);

    // Crear Screening + ContextPass ACTIVE en BD para verificar invalidación inmediata en revoke (RF-IDN-04 CA-02)
    const screening = await prisma.screening.create({
      data: {
        userId: studentAuth.user.id,
        schoolIdSnapshot: schoolId as string,
        overallRiskLevel: 'MILD',
        triggersSelected: [],
        status: 'AI_COMPLETED',
      },
    });
    const activePass = await prisma.contextPass.create({
      data: {
        userId: studentAuth.user.id,
        screeningId: screening.id,
        qrTokenHash: createHash('sha256').update(`qr-${testRunId}`).digest('hex'),
        shortCodeHash: createHash('sha256').update(`sc-${testRunId}`).digest('hex'),
        shortCodeHint: 'MC',
        encryptedClinicalSnapshot: 'v1:test-snapshot-for-revocation',
        encryptionKeyVersion: 1,
        status: 'ACTIVE',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    // Revocar consentimiento -> invalida consent, invalida ContextPass ACTIVE y re-bloquea 422 inmediatamente
    const revokeRes = await request(server)
      .post('/api/v1/consents/revoke')
      .set('Cookie', studentCookies.join('; '))
      .set('X-CSRF-Token', studentAuth.csrfToken)
      .expect(200);
    const revokeBody = RevokeConsentResponseSchema.parse(revokeRes.body);
    expect(revokeBody.revoked).toBe(true);
    expect(revokeBody.revokedConsentsCount).toBe(1);
    expect(revokeBody.revokedPassesCount).toBe(1);

    const updatedPass = await prisma.contextPass.findUniqueOrThrow({
      where: { id: activePass.id },
    });
    expect(updatedPass.status).toBe('REVOKED');
    expect(updatedPass.revokedAt).not.toBeNull();

    const blockedAfterRevoke = await request(server)
      .get('/api/v1/_probe/consent-guarded')
      .set('Cookie', studentCookies.join('; '))
      .expect(422);
    expect(ErrorEnvelopeSchema.parse(blockedAfterRevoke.body).errorCode).toBe('CONSENT_REQUIRED');

    const acceptAudit = await prisma.auditLog.findFirst({
      where: { actorUserId: studentAuth.user.id, action: 'CONSENT_ACCEPTED' },
    });
    const revokeAudit = await prisma.auditLog.findFirst({
      where: { actorUserId: studentAuth.user.id, action: 'CONSENT_REVOKED' },
    });
    expect(acceptAudit).not.toBeNull();
    expect(acceptAudit?.ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(revokeAudit).not.toBeNull();
  });

  it('rejects unauthenticated and non-STUDENT roles on /api/v1/consents/current', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    const unauth = await request(server).get('/api/v1/consents/current').expect(401);
    expect(ErrorEnvelopeSchema.parse(unauth.body).errorCode).toBe('UNAUTHENTICATED');

    const csrfAdmin = await fetchCsrf(server);
    const adminLogin = await request(server)
      .post('/api/v1/auth/login')
      .set('Cookie', csrfAdmin.cookies.join('; '))
      .set('X-CSRF-Token', csrfAdmin.csrfToken)
      .send({
        email: 'admin.unsch@menteclara.local',
        password: process.env['SEED_DEMO_PASSWORD'] ?? 'MenteClara#UNSCH2026',
      })
      .expect(200);
    const adminCookies = mergeCookies([], adminLogin.headers['set-cookie']);

    const adminAttempt = await request(server)
      .get('/api/v1/consents/current')
      .set('Cookie', adminCookies.join('; '))
      .expect(403);
    expect(ErrorEnvelopeSchema.parse(adminAttempt.body).errorCode).toBe('INSUFFICIENT_ROLE');
  });
});
