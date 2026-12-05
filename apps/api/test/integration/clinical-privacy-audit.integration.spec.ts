import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { ErrorEnvelopeSchema, PublicFacultiesResponseSchema } from '@campusmente/contracts';
import { Controller, Get, INestApplication, Param, Post, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureAppMiddleware } from '../../src/app.factory';
import { AppModule } from '../../src/app.module';
import { AuditLogService } from '../../src/core/audit/audit-log.service';
import { PrismaAuditLogRepository } from '../../src/infrastructure/audit/prisma-audit-log.repository';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';
import { ClinicalResource, Roles } from '../../src/modules/identity/presentation/auth.decorators';
import { ClinicalPrivacyGuard } from '../../src/modules/identity/presentation/guards/clinical-privacy.guard';
import { CsrfGuard } from '../../src/modules/identity/presentation/guards/csrf.guard';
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
      'Seguridad: clinical-privacy-audit.integration.spec bloquea puerto 5432 para no alterar PostgreSQL nativo.',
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

@Controller('api/v1/_probe/clinical')
@UseGuards(SessionGuard, CsrfGuard, ClinicalPrivacyGuard, RolesGuard)
class ClinicalPrivacyProbeController {
  @Get('screenings/:id')
  @Roles('STUDENT')
  @ClinicalResource('SCREENINGS')
  readScreening(@Param('id') id: string): { screeningId: string } {
    return { screeningId: id };
  }

  @Post('calm-tools/sessions')
  @Roles('STUDENT')
  @ClinicalResource('CALM_TOOLS')
  createCalmSession(): { ok: true } {
    return { ok: true };
  }

  @Get('checkins/today')
  @Roles('STUDENT')
  @ClinicalResource('CHECKINS')
  readCheckin(): { ok: true } {
    return { ok: true };
  }

  @Post('context-passes/:id/resolve')
  @Roles('PSYCHOLOGIST')
  @ClinicalResource('CONTEXT_PASSES')
  resolvePass(@Param('id') id: string): { passId: string } {
    return { passId: id };
  }
}

describe('MC-IDN-004 Immutable AuditLogService & ClinicalPrivacyGuard Negative Suite (real DB + Redis)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: Redis;
  let auditLogService: AuditLogService;
  const createdEmails: string[] = [];
  const testRunId = randomUUID().slice(0, 8);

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
      controllers: [ClinicalPrivacyProbeController],
    }).compile();

    app = moduleRef.createNestApplication();
    configureAppMiddleware(app);
    await app.init();

    prisma = moduleRef.get<PrismaService>(PrismaService);
    auditLogService = moduleRef.get<AuditLogService>(AuditLogService);
  }, 20_000);

  afterAll(async () => {
    if (prisma) {
      await prisma.auditLog.deleteMany({
        where: {
          OR: [
            { action: `REDACTION_CHECK_${testRunId}` },
            { resourceId: { in: [`scr-${testRunId}`, `pass-${testRunId}`] } },
          ],
        },
      });
      if (createdEmails.length > 0) {
        await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
      }
    }
    if (redis) {
      await redis.quit();
    }
    await app?.close();
  });

  it('rejects ADMIN with 403 CLINICAL_PRIVACY_VIOLATION across all 4 clinical resource routes and records DENIED audit_logs with HMAC ipHash', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];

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

    const targets: Array<{
      method: 'get' | 'post';
      url: string;
      resourceType: string;
      resourceId: string | null;
    }> = [
      {
        method: 'get',
        url: `/api/v1/_probe/clinical/screenings/scr-${testRunId}`,
        resourceType: 'SCREENINGS',
        resourceId: `scr-${testRunId}`,
      },
      {
        method: 'post',
        url: '/api/v1/_probe/clinical/calm-tools/sessions',
        resourceType: 'CALM_TOOLS',
        resourceId: null,
      },
      {
        method: 'get',
        url: '/api/v1/_probe/clinical/checkins/today',
        resourceType: 'CHECKINS',
        resourceId: null,
      },
      {
        method: 'post',
        url: `/api/v1/_probe/clinical/context-passes/pass-${testRunId}/resolve`,
        resourceType: 'CONTEXT_PASSES',
        resourceId: `pass-${testRunId}`,
      },
    ];

    const clientIp = '203.0.113.88';
    for (const target of targets) {
      const req = request(server)
        [target.method](target.url)
        .set('Cookie', adminCookies.join('; '))
        .set('X-Forwarded-For', clientIp);
      if (target.method === 'post') {
        req.set('X-CSRF-Token', adminAuth.csrfToken);
      }
      const res = await req.expect(403);
      expect(ErrorEnvelopeSchema.parse(res.body).errorCode).toBe('CLINICAL_PRIVACY_VIOLATION');

      const auditRow = await prisma.auditLog.findFirst({
        where: {
          actorUserId: adminAuth.user.id,
          actorRole: 'ADMIN',
          action: 'CLINICAL_ACCESS_BLOCKED',
          resourceType: target.resourceType,
          resourceId: target.resourceId,
          outcome: 'DENIED',
        },
        orderBy: { createdAt: 'desc' },
      });
      expect(auditRow).not.toBeNull();
      expect(auditRow?.ipHash).toMatch(/^[0-9a-f]{64}$/);
      expect(JSON.stringify(auditRow?.metadata)).not.toContain(clientIp);
    }
  }, 15_000);

  it('allows STUDENT and PSYCHOLOGIST on their authorized clinical routes and enforces append-only PII-redacted AuditLogService persistence', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    const studentEmail = `est.privacy.${testRunId}@menteclara.local`;
    createdEmails.push(studentEmail);
    const facultiesRes = await request(server).get('/api/v1/public/faculties').expect(200);
    const schoolId = PublicFacultiesResponseSchema.parse(facultiesRes.body)
      .faculties.flatMap((f) => f.schools)
      .find((s) => s.code === 'IS')?.id;
    const csrfReg = await fetchCsrf(server);
    const regRes = await request(server)
      .post('/api/v1/auth/register')
      .set('Cookie', csrfReg.cookies.join('; '))
      .set('X-CSRF-Token', csrfReg.csrfToken)
      .send({
        email: studentEmail,
        password: 'ClaveSeguraUNSCH#2026',
        schoolId,
        academicCycle: 6,
      })
      .expect(201);
    const studentCookies = mergeCookies([], regRes.headers['set-cookie']);
    const studentAuth = regRes.body as { csrfToken: string };

    await request(server)
      .get('/api/v1/_probe/clinical/screenings/scr-own')
      .set('Cookie', studentCookies.join('; '))
      .expect(200);
    await request(server)
      .post('/api/v1/_probe/clinical/calm-tools/sessions')
      .set('Cookie', studentCookies.join('; '))
      .set('X-CSRF-Token', studentAuth.csrfToken)
      .expect(201);

    // STUDENT sigue bloqueado por RolesGuard en endpoint exclusivo de PSYCHOLOGIST
    const studentOnPsych = await request(server)
      .post('/api/v1/_probe/clinical/context-passes/pass-1/resolve')
      .set('Cookie', studentCookies.join('; '))
      .set('X-CSRF-Token', studentAuth.csrfToken)
      .expect(403);
    expect(ErrorEnvelopeSchema.parse(studentOnPsych.body).errorCode).toBe('INSUFFICIENT_ROLE');

    // PSYCHOLOGIST sí pasa ClinicalPrivacyGuard + RolesGuard en context-passes
    const csrfPsych = await fetchCsrf(server);
    const psychLogin = await request(server)
      .post('/api/v1/auth/login')
      .set('Cookie', csrfPsych.cookies.join('; '))
      .set('X-CSRF-Token', csrfPsych.csrfToken)
      .send({
        email: 'psicologo.unsch@menteclara.local',
        password: process.env['SEED_DEMO_PASSWORD'] ?? 'MenteClara#UNSCH2026',
      })
      .expect(200);
    const psychCookies = mergeCookies([], psychLogin.headers['set-cookie']);
    const psychAuth = psychLogin.body as { csrfToken: string };

    await request(server)
      .post('/api/v1/_probe/clinical/context-passes/pass-1/resolve')
      .set('Cookie', psychCookies.join('; '))
      .set('X-CSRF-Token', psychAuth.csrfToken)
      .expect(201);

    // Verificar repositorio append-only sin métodos update/delete y redacción en BD real
    const repoMethods = Object.getOwnPropertyNames(PrismaAuditLogRepository.prototype);
    expect(repoMethods.some((name) => /update|delete|remove/i.test(name))).toBe(false);

    const savedAudit = await auditLogService.recordEvent({
      action: `REDACTION_CHECK_${testRunId}`,
      resourceType: 'SYSTEM_TEST',
      resourceId: testRunId,
      outcome: 'SUCCESS',
      ipAddress: '192.0.2.44',
      metadata: {
        email: studentEmail,
        freeText: 'Texto clínico confidencial',
        safeTag: 'checked',
      },
    });
    expect(savedAudit.ipHash).toMatch(/^[0-9a-f]{64}$/);
    const recent = await auditLogService.listRecentEvents({
      action: `REDACTION_CHECK_${testRunId}`,
      limit: 5,
    });
    expect(recent).toHaveLength(1);
    expect(recent[0]?.metadata).toEqual({
      email: '[REDACTED]',
      freeText: '[REDACTED]',
      safeTag: 'checked',
    });
  }, 15_000);
});
