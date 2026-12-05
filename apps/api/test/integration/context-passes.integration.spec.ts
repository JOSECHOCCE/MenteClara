import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureAppMiddleware } from '../../src/app.factory';
import { AppModule } from '../../src/app.module';
import { CRYPTO_PORT, type CryptoPort } from '../../src/core/ports/crypto.port';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';
import {
  formatLimaCalendarDate,
  parseCalendarDateUtc,
} from '../../src/modules/checkins/domain/checkin-trends.engine';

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
      'Seguridad: context-passes.integration.spec bloquea puerto 5432 para no alterar PostgreSQL nativo.',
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

describe('MC-DOM-003 Discreet Context Pass (AES-256-GCM, QR + 6-Char Code) & Psychologist Reception (real DB + Redis)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cryptoPort: CryptoPort;

  const runId = randomUUID().slice(0, 8);
  let studentUserId = '';
  let psychologistUserId = '';
  let adminUserId = '';
  let screeningId = '';
  let studentCookies = '';
  let studentCsrf = '';
  let psyCookies = '';
  let psyCsrf = '';
  let adminCookies = '';
  let adminCsrf = '';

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

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureAppMiddleware(app);
    await app.init();

    prisma = moduleRef.get<PrismaService>(PrismaService);
    cryptoPort = moduleRef.get<CryptoPort>(CRYPTO_PORT);

    const school = await prisma.school.findFirstOrThrow();
    const pwHash = await cryptoPort.hashPassword('ClaveSegura2026!');

    const stu = await prisma.user.create({
      data: {
        email: `mc.dom003.stu.${runId}@unsch.edu.pe`,
        passwordHash: pwHash,
        displayAlias: 'Estudiante Pase Discreto',
        role: 'STUDENT',
        status: 'ACTIVE',
        schoolId: school.id,
        academicCycle: 6,
      },
    });
    studentUserId = stu.id;

    const psy = await prisma.user.create({
      data: {
        email: `mc.dom003.psy.${runId}@unsch.edu.pe`,
        passwordHash: pwHash,
        displayAlias: 'Psicóloga OGBU-UNSCH',
        role: 'PSYCHOLOGIST',
        status: 'ACTIVE',
      },
    });
    psychologistUserId = psy.id;

    const adm = await prisma.user.create({
      data: {
        email: `mc.dom003.adm.${runId}@unsch.edu.pe`,
        passwordHash: pwHash,
        displayAlias: 'Admin Bloqueado Pase',
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    adminUserId = adm.id;

    // Aceptar consentimiento para estudiante
    const stuAuth = await loginAs(stu.email, 'ClaveSegura2026!');
    studentCookies = stuAuth.cookies;
    studentCsrf = stuAuth.csrfToken;

    await request(app.getHttpServer())
      .post('/api/v1/consents/accept')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({
        acceptedScreening: true,
        acceptedAiProcessing: true,
        acceptedAnonymizedStats: true,
      })
      .expect(200);

    // Crear un tamizaje completado + reporte preclínico cifrado + 1 check-in reciente
    const createdScreening = await prisma.screening.create({
      data: {
        userId: studentUserId,
        schoolIdSnapshot: school.id,
        academicCycleSnapshot: 6,
        status: 'AI_COMPLETED',
        overallRiskLevel: 'MODERATE',
        triggersSelected: ['EXAMS', 'SLEEP_DEPRIVATION'],
        dimensionScores: {
          create: [
            {
              dimension: 'ANXIETY',
              rawScore: 12,
              maxScore: 21,
              normalizedPct: 57.14,
              severity: 'MODERATE',
              interpretationKey: 'anxiety.moderate',
            },
            {
              dimension: 'MOOD',
              rawScore: 7,
              maxScore: 27,
              normalizedPct: 25.93,
              severity: 'MILD',
              interpretationKey: 'mood.mild',
            },
            {
              dimension: 'ACADEMIC_BURNOUT',
              rawScore: 13,
              maxScore: 20,
              normalizedPct: 65,
              severity: 'MODERATE',
              interpretationKey: 'academic_burnout.moderate',
            },
            {
              dimension: 'SLEEP',
              rawScore: 9,
              maxScore: 16,
              normalizedPct: 56.25,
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
    screeningId = createdScreening.id;

    const briefEncrypted = await cryptoPort.encryptText(
      JSON.stringify({
        tenSecondHeadline:
          'Ansiedad moderada y desfase de sueño por exámenes parciales sin riesgo agudo.',
        primaryAcademicStressors: ['EXAMS', 'SLEEP_DEPRIVATION'],
        contextualObservations: ['Carga universitaria alta en ciclo 6.'],
        consistencyNote: 'Puntajes consistentes con relato.',
        suggestedInterviewFocus: 'Abordar higiene de sueño y manejo de exámenes.',
      }),
      `screening:psychologist-brief:${screeningId}`,
    );

    await prisma.aiPreclinicalReport.create({
      data: {
        screeningId,
        studentEmpathicSummary: 'Resumen empático del estudiante.',
        identifiedStressors: { primaryAcademicStressors: ['EXAMS'] },
        recommendedTools: ['BREATHING'],
        ragChunkIds: [],
        psychologistBriefEncrypted: briefEncrypted,
        encryptionKeyVersion: cryptoPort.getActiveKeyVersion(),
        modelUsed: 'gemini-2.5-pro',
        tierUsed: 'REASONING',
        gatewayCached: false,
        latencyMs: 1200,
        totalTokens: 280,
        fallbackUsed: false,
      },
    });

    await prisma.dailyCheckin.create({
      data: {
        userId: studentUserId,
        checkinDate: parseCalendarDateUtc(formatLimaCalendarDate(new Date())),
        moodScore: 3,
        sleepScore: 2,
        academicLoadScore: 2,
      },
    });

    const psyAuth = await loginAs(psy.email, 'ClaveSegura2026!');
    psyCookies = psyAuth.cookies;
    psyCsrf = psyAuth.csrfToken;

    const admAuth = await loginAs(adm.email, 'ClaveSegura2026!');
    adminCookies = admAuth.cookies;
    adminCsrf = admAuth.csrfToken;
  }, 25_000);

  afterAll(async () => {
    if (prisma) {
      const ids = [studentUserId, psychologistUserId, adminUserId].filter(Boolean);
      if (ids.length > 0) {
        await prisma.contextPass.deleteMany({ where: { userId: { in: ids } } });
        await prisma.dailyCheckin.deleteMany({ where: { userId: { in: ids } } });
        await prisma.auditLog.deleteMany({ where: { actorUserId: { in: ids } } });
        await prisma.user.deleteMany({ where: { id: { in: ids } } });
      }
    }
    await app?.close();
  });

  it('blocks ADMIN with 403 CLINICAL_PRIVACY_VIOLATION on both student and psychologist pass endpoints', async () => {
    const stuRoute = await request(app.getHttpServer())
      .get('/api/v1/context-passes/active')
      .set('Cookie', adminCookies)
      .expect(403);
    expect((stuRoute.body as { errorCode: string }).errorCode).toBe('CLINICAL_PRIVACY_VIOLATION');

    const psyRoute = await request(app.getHttpServer())
      .post('/api/v1/psychologist/passes/resolve')
      .set('Cookie', adminCookies)
      .set('X-CSRF-Token', adminCsrf)
      .send({ shortCode: 'AB3K9Z' })
      .expect(403);
    expect((psyRoute.body as { errorCode: string }).errorCode).toBe('CLINICAL_PRIVACY_VIOLATION');
  });

  it('completes Student -> Psychologist flow via qrToken & 6-char shortCode, logs audit trail, and closes pass as ATTENDED', async () => {
    // 1. Estudiante emite pase discreto (retorna qrToken y shortCode por única vez)
    const issueRes = await request(app.getHttpServer())
      .post('/api/v1/context-passes')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({ screeningId })
      .expect(201);

    const issued = issueRes.body as {
      passId: string;
      status: string;
      qrToken: string;
      shortCode: string;
      shortCodeHint: string;
      expiresAt: string;
    };
    expect(issued.status).toBe('ACTIVE');
    expect(issued.qrToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(issued.shortCode).toHaveLength(6);
    expect(issued.shortCodeHint).toBe(issued.shortCode.slice(0, 2));

    // Comprobar que BD solo almacena hashes y snapshot cifrado AES-256-GCM (cero texto plano)
    const dbPass = await prisma.contextPass.findUniqueOrThrow({ where: { id: issued.passId } });
    expect(dbPass.qrTokenHash).not.toBe(issued.qrToken);
    expect(dbPass.shortCodeHash).not.toBe(issued.shortCode);
    expect(dbPass.encryptedClinicalSnapshot).not.toContain('Estudiante Pase Discreto');
    expect(dbPass.encryptedClinicalSnapshot).not.toContain('Ansiedad moderada');

    // GET /active expone metadatos sin filtrar qrToken/shortCode ni ciphertext
    const activeRes = await request(app.getHttpServer())
      .get('/api/v1/context-passes/active')
      .set('Cookie', studentCookies)
      .expect(200);
    expect(JSON.stringify(activeRes.body)).not.toContain(issued.qrToken);
    expect(JSON.stringify(activeRes.body)).not.toContain(issued.shortCode);
    expect((activeRes.body as { pass: { passId: string } }).pass.passId).toBe(issued.passId);

    // 2. Psicólogo resuelve por qrToken
    const qrResolve = await request(app.getHttpServer())
      .post('/api/v1/psychologist/passes/resolve')
      .set('Cookie', psyCookies)
      .set('X-CSRF-Token', psyCsrf)
      .send({ qrToken: issued.qrToken })
      .expect(200);
    const qrBody = qrResolve.body as {
      passId: string;
      snapshot: {
        studentAlias: string;
        overallRiskLevel: string;
        dimensions: Array<{ dimension: string }>;
        psychologistBrief: { tenSecondHeadline: string } | null;
      };
    };
    expect(qrBody.passId).toBe(issued.passId);
    expect(qrBody.snapshot.studentAlias).toBe('Estudiante Pase Discreto');
    expect(qrBody.snapshot.dimensions).toHaveLength(5);
    expect(qrBody.snapshot.psychologistBrief?.tenSecondHeadline).toContain('Ansiedad moderada');

    // 3. Psicólogo resuelve también por shortCode de 6 caracteres (con guión/minúsculas)
    const codeWithDash = `${issued.shortCode.slice(0, 3).toLowerCase()}-${issued.shortCode.slice(3)}`;
    const codeResolve = await request(app.getHttpServer())
      .post('/api/v1/psychologist/passes/resolve')
      .set('Cookie', psyCookies)
      .set('X-CSRF-Token', psyCsrf)
      .send({ shortCode: codeWithDash })
      .expect(200);
    expect((codeResolve.body as { passId: string }).passId).toBe(issued.passId);

    // Auditoría inmutable obligatoria registrada para el psicólogo
    const resolveAudits = await prisma.auditLog.count({
      where: {
        actorUserId: psychologistUserId,
        action: 'CONTEXT_PASS_RESOLVED',
        resourceId: issued.passId,
        outcome: 'SUCCESS',
      },
    });
    expect(resolveAudits).toBe(2);

    // 4. Psicólogo marca el pase como ATTENDED
    const attendRes = await request(app.getHttpServer())
      .post(`/api/v1/psychologist/passes/${issued.passId}/attend`)
      .set('Cookie', psyCookies)
      .set('X-CSRF-Token', psyCsrf)
      .expect(200);
    expect((attendRes.body as { status: string; attendedAt: string }).status).toBe('ATTENDED');

    // Estudiante ve la confirmación ATTENDED en GET /active
    const afterAttendActive = await request(app.getHttpServer())
      .get('/api/v1/context-passes/active')
      .set('Cookie', studentCookies)
      .expect(200);
    expect(
      (afterAttendActive.body as { pass: { status: string; attendedAt: string } }).pass.status,
    ).toBe('ATTENDED');

    // Reutilizar el pase ya atendido debe ser rechazado con 404 PASS_NOT_FOUND_OR_INACTIVE
    const replayRes = await request(app.getHttpServer())
      .post('/api/v1/psychologist/passes/resolve')
      .set('Cookie', psyCookies)
      .set('X-CSRF-Token', psyCsrf)
      .send({ qrToken: issued.qrToken })
      .expect(404);
    expect((replayRes.body as { errorCode: string }).errorCode).toBe('PASS_NOT_FOUND_OR_INACTIVE');
  });

  it('rejects revoked passes (404), rejects expired 7-day passes (410), and enforces 10 req/min rate limit (429)', async () => {
    // Emitir pase A y luego emitir pase B -> pase A queda REVOKED automáticamente
    const passARes = await request(app.getHttpServer())
      .post('/api/v1/context-passes')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({ screeningId })
      .expect(201);
    const passA = passARes.body as { passId: string; qrToken: string };

    const passBRes = await request(app.getHttpServer())
      .post('/api/v1/context-passes')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({ screeningId })
      .expect(201);
    const passB = passBRes.body as { passId: string; shortCode: string };

    // Pase A fue revocado al emitir B -> 404
    const revokedARes = await request(app.getHttpServer())
      .post('/api/v1/psychologist/passes/resolve')
      .set('Cookie', psyCookies)
      .set('X-CSRF-Token', psyCsrf)
      .send({ qrToken: passA.qrToken })
      .expect(404);
    expect((revokedARes.body as { errorCode: string }).errorCode).toBe(
      'PASS_NOT_FOUND_OR_INACTIVE',
    );

    // Revocación manual explícita de pase B -> 404
    await request(app.getHttpServer())
      .post(`/api/v1/context-passes/${passB.passId}/revoke`)
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .expect(200);

    const revokedBRes = await request(app.getHttpServer())
      .post('/api/v1/psychologist/passes/resolve')
      .set('Cookie', psyCookies)
      .set('X-CSRF-Token', psyCsrf)
      .send({ shortCode: passB.shortCode })
      .expect(404);
    expect((revokedBRes.body as { errorCode: string }).errorCode).toBe(
      'PASS_NOT_FOUND_OR_INACTIVE',
    );

    // Emitir pase C y forzar expiración > 7 días en DB -> 410 PASS_EXPIRED
    const passCRes = await request(app.getHttpServer())
      .post('/api/v1/context-passes')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({ screeningId })
      .expect(201);
    const passC = passCRes.body as { passId: string; qrToken: string };

    await prisma.contextPass.update({
      where: { id: passC.passId },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const expiredRes = await request(app.getHttpServer())
      .post('/api/v1/psychologist/passes/resolve')
      .set('Cookie', psyCookies)
      .set('X-CSRF-Token', psyCsrf)
      .send({ qrToken: passC.qrToken })
      .expect(410);
    expect((expiredRes.body as { errorCode: string }).errorCode).toBe('PASS_EXPIRED');

    // Rate limit 10 req/min en /psychologist/passes/resolve: ya hicimos 6 llamadas previas, completar hasta disparar 429
    let hitRateLimit = false;
    for (let i = 0; i < 8; i += 1) {
      const attempt = await request(app.getHttpServer())
        .post('/api/v1/psychologist/passes/resolve')
        .set('Cookie', psyCookies)
        .set('X-CSRF-Token', psyCsrf)
        .send({ shortCode: 'ZZZZZZ' });
      if (attempt.status === 429) {
        expect((attempt.body as { errorCode: string }).errorCode).toBe('RATE_LIMIT_EXCEEDED');
        hitRateLimit = true;
        break;
      }
    }
    expect(hitRateLimit).toBe(true);
  });
});
