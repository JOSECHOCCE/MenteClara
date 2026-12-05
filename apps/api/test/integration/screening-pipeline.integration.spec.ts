import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureAppMiddleware } from '../../src/app.factory';
import { AppModule } from '../../src/app.module';
import { CRYPTO_PORT, type CryptoPort } from '../../src/core/ports/crypto.port';
import { QUEUE_PORT, type QueuePort } from '../../src/core/ports/queue.port';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';
import { BULLMQ_QUEUE_OPTIONS } from '../../src/infrastructure/queue/bullmq-queue.adapter';
import { REDIS_SCREENING_EVENTS_OPTIONS } from '../../src/infrastructure/screening/redis-screening-events.adapter';
import { AnalyzeScreeningProcessor } from '../../src/modules/screening/application/analyze-screening.processor';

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
      'Seguridad: screening-pipeline.integration.spec bloquea puerto 5432 para no alterar PostgreSQL nativo.',
    );
  }
}

class EphemeralScreeningAiGateway {
  private server: http.Server | null = null;
  baseUrl = '';
  generateCalls = 0;

  async start(): Promise<void> {
    this.server = http.createServer((req, res) => {
      void this.handle(req, res);
    });
    await new Promise<void>((resolve) => {
      this.server?.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = this.server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind ephemeral AI gateway');
    }
    this.baseUrl = `http://127.0.0.1:${addr.port}/v1/test/gw`;
  }

  async stop(): Promise<void> {
    if (!this.server) return;
    await new Promise<void>((resolve) => {
      this.server?.close(() => resolve());
    });
    this.server = null;
  }

  private async handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
    }
    const url = req.url ?? '';

    if (url.includes('batchEmbedContents')) {
      const payload = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
        requests?: Array<unknown>;
      };
      const embeddings = (payload.requests ?? []).map(() => ({
        values: new Array<number>(768).fill(0.036),
      }));
      res.writeHead(200, { 'content-type': 'application/json', 'cf-aig-cache-status': 'MISS' });
      res.end(JSON.stringify({ embeddings, usageMetadata: { totalTokenCount: 24 } }));
      return;
    }

    this.generateCalls += 1;
    const structured = {
      studentView: {
        empathicReflection:
          'Se nota que las últimas semanas de parciales y desvelos te han exigido mucho esfuerzo sostenido. Tus puntajes muestran tensión académica acumulada y descanso insuficiente, señales comprensibles cuando la carga universitaria se concentra.',
        dimensionConnections: [
          'El descanso nocturno fragmentado intensifica la fatiga mental y la ansiedad frente a evaluaciones.',
          'La sobrecarga de entregas universitarias reduce tu margen de recuperación diaria.',
        ],
        recommendedTools: ['BREATHING', 'ACADEMIC_UNBLOCKER'],
        suggestUnschVisit: true,
        practicalNextStep:
          'Hoy realiza 2 minutos de respiración 4-7-8 antes de dormir y divide tu pendiente principal en 3 micro-pasos.',
      },
      psychologistBrief: {
        tenSecondHeadline:
          'Estudiante UNSCH con ansiedad moderada, burnout elevado e higiene de sueño afectada en semana de parciales.',
        primaryAcademicStressors: ['EXAMS', 'SLEEP_DEPRIVATION'],
        contextualObservations: [
          'Puntajes deterministas muestran carga académica sostenida sin señales de riesgo agudo.',
          'Relato libre coincide con desvelos previos a evaluaciones.',
        ],
        consistencyNote:
          'Relato subjetivo coherente con elevación en GAD-7, burnout académico y sueño.',
        suggestedInterviewFocus:
          'Explorar organización de horarios de estudio nocturno y estrategias breves de regulación en OGBU-UNSCH.',
      },
    };

    res.writeHead(200, { 'content-type': 'application/json', 'cf-aig-cache-status': 'MISS' });
    res.end(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify(structured) }] } }],
        usageMetadata: { totalTokenCount: 310 },
      }),
    );
  }
}

interface ParsedSseEvent {
  event: string;
  data: Record<string, unknown>;
}

function consumeFirstTerminalSseEvent(
  baseUrl: string,
  streamPath: string,
  cookieHeader: string,
  timeoutMs = 15_000,
): Promise<ParsedSseEvent> {
  return new Promise((resolve, reject) => {
    const targetUrl = new URL(streamPath, baseUrl);
    const req = http.request(
      targetUrl,
      {
        method: 'GET',
        headers: {
          Cookie: cookieHeader,
          Accept: 'text/event-stream',
        },
      },
      (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`SSE devolvió HTTP ${String(res.statusCode)}`));
          res.resume();
          return;
        }
        let buffer = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          buffer += chunk;
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            const lines = frame.split('\n').map((l) => l.trim());
            const eventLine = lines.find((l) => l.startsWith('event:'));
            const dataLine = lines.find((l) => l.startsWith('data:'));
            if (!eventLine || !dataLine) continue;
            const eventName = eventLine.slice('event:'.length).trim();
            if (
              eventName === 'ai.completed' ||
              eventName === 'ai.fallback' ||
              eventName === 'crisis.locked'
            ) {
              clearTimeout(timer);
              const parsed = JSON.parse(dataLine.slice('data:'.length).trim()) as Record<
                string,
                unknown
              >;
              req.destroy();
              resolve({ event: eventName, data: parsed });
              return;
            }
          }
        });
        res.on('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
      },
    );

    const timer = setTimeout(() => {
      req.destroy();
      reject(new Error('Timeout esperando evento terminal SSE (ai.completed / ai.fallback).'));
    }, timeoutMs);

    req.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    req.end();
  });
}

function extractCookies(setCookieHeaders: string[] | undefined): string {
  return (setCookieHeaders ?? []).map((c) => c.split(';')[0] ?? '').join('; ');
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

function buildModeratePayload(freeText?: string) {
  return {
    gad7: [2, 2, 2, 2, 2, 1, 1],
    phq9: [1, 1, 1, 1, 1, 1, 1, 1, 0],
    burnoutUnsch: [3, 3, 3, 3, 3],
    sleepBrief: [3, 3, 2, 2],
    safetyDirectConfirmation: 0 as const,
    triggersSelected: ['EXAMS', 'SLEEP_DEPRIVATION'],
    ...(freeText !== undefined ? { freeText } : {}),
  };
}

describe('MC-AI-004 Hybrid Two-Speed Screening Pipeline, BullMQ Worker & Redis SSE (real DB + Redis)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let prisma: PrismaService;
  let cryptoPort: CryptoPort;
  let processor: AnalyzeScreeningProcessor;
  let redis: Redis;
  let gateway: EphemeralScreeningAiGateway;

  const runId = randomUUID().slice(0, 8);
  const queuePrefix = `mc:scrq:${runId}`;
  const sseStatePrefix = `mc:scrsse:${runId}:state:`;
  const ssePubSubPrefix = `mc:scrsse:${runId}:pubsub:`;
  const savedEnv: Record<string, string | undefined> = {};

  let schoolId = '';
  let studentEmail = '';
  let studentUserId = '';
  let studentCookies = '';
  let studentCsrf = '';
  let secondStudentCookies = '';
  let adminEmail = '';
  let adminUserId = '';
  let adminCookies = '';
  let secondStudentUserId = '';

  async function loginAs(
    email: string,
    password: string,
  ): Promise<{ cookies: string; csrfToken: string }> {
    const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf').expect(200);
    const preCookies = extractCookies(csrfRes.headers['set-cookie'] as string[] | undefined);
    const preCsrf = (csrfRes.body as { csrfToken: string }).csrfToken;

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Cookie', preCookies)
      .set('X-CSRF-Token', preCsrf)
      .send({ email, password })
      .expect(200);

    const cookies = mergeCookies(
      preCookies,
      loginRes.headers['set-cookie'] as string[] | undefined,
    );
    const csrfToken = (loginRes.body as { csrfToken: string }).csrfToken;
    return { cookies, csrfToken };
  }

  beforeAll(async () => {
    assertSafeDockerDatabaseUrl();
    gateway = new EphemeralScreeningAiGateway();
    await gateway.start();

    for (const key of ['AI_ENABLED', 'AI_GATEWAY_BASE_URL', 'GEMINI_API_KEY', 'PROCESS_ROLE']) {
      savedEnv[key] = process.env[key];
    }

    process.env['DATABASE_URL'] = process.env['DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
    process.env['REDIS_URL'] = REDIS_URL;
    process.env['AI_ENABLED'] = 'true';
    process.env['AI_GATEWAY_BASE_URL'] = gateway.baseUrl;
    process.env['GEMINI_API_KEY'] = 'test-screening-gemini-key';
    process.env['PROCESS_ROLE'] = 'all';

    redis = new Redis(REDIS_URL);
    await redis.ping();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(BULLMQ_QUEUE_OPTIONS)
      .useValue({ redisUrl: REDIS_URL, prefix: queuePrefix, processRole: 'all' })
      .overrideProvider(REDIS_SCREENING_EVENTS_OPTIONS)
      .useValue({
        redisUrl: REDIS_URL,
        statePrefix: sseStatePrefix,
        pubSubPrefix: ssePubSubPrefix,
      })
      .compile();

    app = moduleRef.createNestApplication();
    configureAppMiddleware(app);
    await app.init();
    await app.listen(0, '127.0.0.1');
    const addr = app.getHttpServer().address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;

    prisma = moduleRef.get<PrismaService>(PrismaService);
    cryptoPort = moduleRef.get<CryptoPort>(CRYPTO_PORT);
    processor = moduleRef.get<AnalyzeScreeningProcessor>(AnalyzeScreeningProcessor);
    await processor.startWorker();
    await moduleRef.get<QueuePort>(QUEUE_PORT).getQueuesHealth();

    const school = await prisma.school.findFirstOrThrow();
    schoolId = school.id;

    const pwHash = await cryptoPort.hashPassword('ClaveSegura2026!');

    studentEmail = `mc.ai004.stu1.${runId}@unsch.edu.pe`;
    const stu1 = await prisma.user.create({
      data: {
        email: studentEmail,
        passwordHash: pwHash,
        displayAlias: 'Estudiante Tamizaje Uno',
        role: 'STUDENT',
        status: 'ACTIVE',
        schoolId,
        academicCycle: 7,
      },
    });
    studentUserId = stu1.id;

    const stu2 = await prisma.user.create({
      data: {
        email: `mc.ai004.stu2.${runId}@unsch.edu.pe`,
        passwordHash: pwHash,
        displayAlias: 'Estudiante Tamizaje Dos',
        role: 'STUDENT',
        status: 'ACTIVE',
        schoolId,
        academicCycle: 5,
      },
    });
    secondStudentUserId = stu2.id;

    adminEmail = `mc.ai004.adm.${runId}@unsch.edu.pe`;
    const adm = await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash: pwHash,
        displayAlias: 'Admin Aislamiento',
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    adminUserId = adm.id;

    const stu1Auth = await loginAs(studentEmail, 'ClaveSegura2026!');
    studentCookies = stu1Auth.cookies;
    studentCsrf = stu1Auth.csrfToken;

    const stu2Auth = await loginAs(stu2.email, 'ClaveSegura2026!');
    secondStudentCookies = stu2Auth.cookies;

    const admAuth = await loginAs(adminEmail, 'ClaveSegura2026!');
    adminCookies = admAuth.cookies;
  }, 25_000);

  afterAll(async () => {
    if (prisma) {
      const ids = [studentUserId, secondStudentUserId, adminUserId].filter(Boolean);
      if (ids.length > 0) {
        await prisma.auditLog.deleteMany({ where: { actorUserId: { in: ids } } });
        await prisma.user.deleteMany({ where: { id: { in: ids } } });
      }
    }
    await app?.close();
    if (redis) {
      for (const pattern of [`${queuePrefix}:*`, `${sseStatePrefix}*`]) {
        const keys = await redis.keys(pattern);
        if (keys.length > 0) await redis.unlink(...keys);
      }
      await redis.quit();
    }
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
    await gateway?.stop();
  });

  it('blocks ADMIN with 403 CLINICAL_PRIVACY_VIOLATION and blocks STUDENT without active consent with 422 CONSENT_REQUIRED', async () => {
    const adminRes = await request(app.getHttpServer())
      .get('/api/v1/screenings')
      .set('Cookie', adminCookies)
      .expect(403);
    expect((adminRes.body as { errorCode: string }).errorCode).toBe('CLINICAL_PRIVACY_VIOLATION');

    const noConsentRes = await request(app.getHttpServer())
      .post('/api/v1/screenings')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send(buildModeratePayload())
      .expect(422);
    expect((noConsentRes.body as { errorCode: string }).errorCode).toBe('CONSENT_REQUIRED');

    // Acepta consentimiento vigente para los flujos reales siguientes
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
  });

  it('scores screening synchronously (< 100 ms), streams real ai.completed via SSE, encrypts brief & freeText in PostgreSQL, and supports SSE reconnect + pagination', async () => {
    const secretNarrative = 'Me cuesta conciliar el sueño por estudiar para los parciales UNSCH.';
    const startMs = performance.now();
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/screenings')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send(buildModeratePayload(secretNarrative))
      .expect(201);
    const elapsedMs = performance.now() - startMs;

    const body = createRes.body as {
      screeningId: string;
      status: string;
      overallRiskLevel: string;
      crisisDetected: boolean;
      dimensions: Array<{ dimension: string; rawScore: number; severity: string }>;
      aiAnalysis: { status: string; streamUrl: string | null };
    };

    expect(body.screeningId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(body.status).toBe('SCORED');
    expect(body.overallRiskLevel).toBe('HIGH');
    expect(body.crisisDetected).toBe(false);
    expect(body.dimensions).toHaveLength(5);
    expect(body.aiAnalysis.status).toBe('PROCESSING');
    expect(body.aiAnalysis.streamUrl).toBe(`/api/v1/screenings/${body.screeningId}/stream`);
    expect(elapsedMs).toBeLessThan(100);

    // Suscribirse al canal SSE real y recibir el evento ai.completed emitido por BullMQ Worker
    const sseEvent = await consumeFirstTerminalSseEvent(
      baseUrl,
      body.aiAnalysis.streamUrl!,
      studentCookies,
    );
    expect(sseEvent.event).toBe('ai.completed');
    expect(sseEvent.data['screeningId']).toBe(body.screeningId);
    expect(sseEvent.data['status']).toBe('AI_COMPLETED');

    // Reconexión SSE lee clave mc:sse:state:{id} en Redis y responde inmediatamente
    const reconnectEvent = await consumeFirstTerminalSseEvent(
      baseUrl,
      body.aiAnalysis.streamUrl!,
      studentCookies,
      5_000,
    );
    expect(reconnectEvent.event).toBe('ai.completed');

    // Verificar cifrado AES-256-GCM en PostgreSQL real para freeText y psychologist_brief_encrypted
    const dbRow = await prisma.screening.findUniqueOrThrow({
      where: { id: body.screeningId },
      include: { aiReport: true, answers: true, dimensionScores: true },
    });
    expect(dbRow.status).toBe('AI_COMPLETED');
    expect(dbRow.answers).toHaveLength(25);
    expect(dbRow.dimensionScores).toHaveLength(5);
    expect(dbRow.freeTextEncrypted).toBeTruthy();
    expect(dbRow.freeTextEncrypted).not.toContain('parciales');
    const decryptedNarrative = await cryptoPort.decryptText(
      dbRow.freeTextEncrypted!,
      `screening:freetext:${studentUserId}`,
    );
    expect(decryptedNarrative).toBe(secretNarrative);

    expect(dbRow.aiReport).not.toBeNull();
    expect(dbRow.aiReport!.psychologistBriefEncrypted).not.toContain('ansiedad moderada');
    const decryptedBrief = JSON.parse(
      await cryptoPort.decryptText(
        dbRow.aiReport!.psychologistBriefEncrypted,
        `screening:psychologist-brief:${body.screeningId}`,
      ),
    ) as { tenSecondHeadline: string };
    expect(decryptedBrief.tenSecondHeadline).toContain('Estudiante UNSCH');

    // GET /api/v1/screenings/:id entrega vista del estudiante SIN exponer el pre-informe cifrado del psicólogo
    const detailRes = await request(app.getHttpServer())
      .get(`/api/v1/screenings/${body.screeningId}`)
      .set('Cookie', studentCookies)
      .expect(200);
    expect(JSON.stringify(detailRes.body)).not.toContain('psychologistBriefEncrypted');
    expect(
      (detailRes.body as { aiReport: { recommendedTools: string[] } }).aiReport.recommendedTools,
    ).toEqual(['BREATHING', 'ACADEMIC_UNBLOCKER']);

    // Otro estudiante no puede leer el tamizaje ajeno
    await request(app.getHttpServer())
      .get(`/api/v1/screenings/${body.screeningId}`)
      .set('Cookie', secondStudentCookies)
      .expect(404);

    // Historial paginado del estudiante
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/screenings?page=1&limit=10')
      .set('Cookie', studentCookies)
      .expect(200);
    const listBody = listRes.body as { items: Array<{ screeningId: string }>; total: number };
    expect(listBody.total).toBeGreaterThanOrEqual(1);
    expect(listBody.items[0]?.screeningId).toBe(body.screeningId);
  }, 25_000);

  it('locks acute crisis synchronously (CRISIS_LOCKED, no LLM call) and records crisis-ack', async () => {
    const callsBefore = gateway.generateCalls;
    const crisisRes = await request(app.getHttpServer())
      .post('/api/v1/screenings')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({
        ...buildModeratePayload(),
        phq9: [0, 0, 0, 0, 0, 0, 0, 0, 1],
      })
      .expect(201);

    const crisisBody = crisisRes.body as {
      screeningId: string;
      status: string;
      overallRiskLevel: string;
      crisisDetected: boolean;
      crisisProtocol: { emergencyContacts: Array<{ phone: string | null }> } | null;
      aiAnalysis: { status: string; streamUrl: string | null };
    };
    expect(crisisBody.status).toBe('CRISIS_LOCKED');
    expect(crisisBody.overallRiskLevel).toBe('CRISIS');
    expect(crisisBody.crisisDetected).toBe(true);
    expect(crisisBody.aiAnalysis.status).toBe('NOT_APPLICABLE');
    expect(crisisBody.crisisProtocol?.emergencyContacts.some((c) => c.phone === '113')).toBe(true);

    const ackRes = await request(app.getHttpServer())
      .post(`/api/v1/screenings/${crisisBody.screeningId}/crisis-ack`)
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .expect(200);
    expect(
      (ackRes.body as { acknowledgedResourcesAt: string }).acknowledgedResourcesAt,
    ).toBeTruthy();

    const crisisRow = await prisma.crisisEvent.findUniqueOrThrow({
      where: { screeningId: crisisBody.screeningId },
    });
    expect(crisisRow.triggerSource).toBe('PHQ9_Q9');
    expect(crisisRow.acknowledgedResourcesAt).not.toBeNull();
    expect(gateway.generateCalls).toBe(callsBefore);
  });

  it('emits ai.fallback via SSE and persists AI_FALLBACK when external AI is disabled', async () => {
    const prevAiEnabled = process.env['AI_ENABLED'];
    process.env['AI_ENABLED'] = 'false';
    try {
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/screenings')
        .set('Cookie', studentCookies)
        .set('X-CSRF-Token', studentCsrf)
        .send(buildModeratePayload('Estrés fuerte por entrega final.'))
        .expect(201);

      const { screeningId, aiAnalysis } = createRes.body as {
        screeningId: string;
        aiAnalysis: { streamUrl: string };
      };

      const sseEvent = await consumeFirstTerminalSseEvent(
        baseUrl,
        aiAnalysis.streamUrl,
        studentCookies,
      );
      expect(sseEvent.event).toBe('ai.fallback');
      expect(sseEvent.data['status']).toBe('AI_FALLBACK');

      const dbRow = await prisma.screening.findUniqueOrThrow({
        where: { id: screeningId },
        include: { aiReport: true },
      });
      expect(dbRow.status).toBe('AI_FALLBACK');
      expect(dbRow.aiReport?.fallbackUsed).toBe(true);
      expect(dbRow.aiReport?.psychologistBriefEncrypted).toBeTruthy();
    } finally {
      process.env['AI_ENABLED'] = prevAiEnabled;
    }
  }, 20_000);
});
