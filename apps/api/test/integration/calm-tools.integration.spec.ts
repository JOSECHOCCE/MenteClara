import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import http from 'node:http';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureAppMiddleware } from '../../src/app.factory';
import { AppModule } from '../../src/app.module';
import { CRYPTO_PORT, type CryptoPort } from '../../src/core/ports/crypto.port';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';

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
      'Seguridad: calm-tools.integration.spec bloquea puerto 5432 para no alterar PostgreSQL nativo.',
    );
  }
}

class EphemeralFastTierGateway {
  private server: http.Server | null = null;
  baseUrl = '';
  calls = 0;

  async start(): Promise<void> {
    this.server = http.createServer((req, res) => {
      void this.handle(req, res);
    });
    await new Promise<void>((resolve) => {
      this.server?.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = this.server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind ephemeral FastTier gateway');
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
    for await (const _chunk of req) {
      // consume request stream
    }
    this.calls += 1;
    const payload = {
      compassionateValidation:
        'Es comprensible sentir frustración cuando una nota baja llega en medio de un semestre exigente en la UNSCH.',
      balancedReframe:
        'Una evaluación difícil refleja un momento puntual y no define tu capacidad ni garantiza que reprobarás todo el ciclo académico.',
      concreteMicroAction:
        'Revisa hoy los 2 errores principales de la práctica durante 15 minutos y anota una duda para tu docente.',
      socraticQuestion:
        '¿Qué evidencia concreta tienes de otras evaluaciones que sí lograste superar este semestre?',
    };
    res.writeHead(200, { 'content-type': 'application/json', 'cf-aig-cache-status': 'MISS' });
    res.end(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
        usageMetadata: { totalTokenCount: 185 },
      }),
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

describe('MC-DOM-001 4 Interactive Calm Tools API (real HTTP + Postgres + Redis + FastTier + AES-256-GCM)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cryptoPort: CryptoPort;
  let gateway: EphemeralFastTierGateway;

  const runId = randomUUID().slice(0, 8);
  const savedEnv: Record<string, string | undefined> = {};
  let studentUserId = '';
  let adminUserId = '';
  let studentCookies = '';
  let studentCsrf = '';
  let adminCookies = '';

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
    gateway = new EphemeralFastTierGateway();
    await gateway.start();

    for (const key of ['AI_ENABLED', 'AI_GATEWAY_BASE_URL', 'GEMINI_API_KEY']) {
      savedEnv[key] = process.env[key];
    }

    process.env['DATABASE_URL'] = process.env['DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
    process.env['REDIS_URL'] = REDIS_URL;
    process.env['AI_ENABLED'] = 'true';
    process.env['AI_GATEWAY_BASE_URL'] = gateway.baseUrl;
    process.env['GEMINI_API_KEY'] = 'test-calm-tools-gemini-key';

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
        email: `mc.dom001.stu.${runId}@unsch.edu.pe`,
        passwordHash: pwHash,
        displayAlias: 'Estudiante Calma',
        role: 'STUDENT',
        status: 'ACTIVE',
        schoolId: school.id,
        academicCycle: 5,
      },
    });
    studentUserId = stu.id;

    const adm = await prisma.user.create({
      data: {
        email: `mc.dom001.adm.${runId}@unsch.edu.pe`,
        passwordHash: pwHash,
        displayAlias: 'Admin Calma',
        role: 'ADMIN',
        status: 'ACTIVE',
      },
    });
    adminUserId = adm.id;

    const stuAuth = await loginAs(stu.email, 'ClaveSegura2026!');
    studentCookies = stuAuth.cookies;
    studentCsrf = stuAuth.csrfToken;

    const admAuth = await loginAs(adm.email, 'ClaveSegura2026!');
    adminCookies = admAuth.cookies;
  }, 25_000);

  afterAll(async () => {
    if (prisma) {
      const ids = [studentUserId, adminUserId].filter(Boolean);
      if (ids.length > 0) {
        await prisma.calmToolSession.deleteMany({ where: { userId: { in: ids } } });
        await prisma.auditLog.deleteMany({ where: { actorUserId: { in: ids } } });
        await prisma.user.deleteMany({ where: { id: { in: ids } } });
      }
    }
    await app?.close();
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
    await gateway?.stop();
  });

  it('blocks ADMIN with 403 CLINICAL_PRIVACY_VIOLATION on /api/v1/calm-tools/history', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/calm-tools/history')
      .set('Cookie', adminCookies)
      .expect(403);
    expect((res.body as { errorCode: string }).errorCode).toBe('CLINICAL_PRIVACY_VIOLATION');
  });

  it('persists BREATHING, ephemeral GROUNDING_54321 and ACADEMIC_UNBLOCKER sessions cleanly', async () => {
    // 1. BREATHING 4-7-8
    const breathRes = await request(app.getHttpServer())
      .post('/api/v1/calm-tools/sessions')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({
        toolType: 'BREATHING',
        preDistressLevel: 8,
        postDistressLevel: 5,
        durationSeconds: 120,
        completed: true,
        breathingMeta: { pattern: 'RELAX_478', cyclesCompleted: 4 },
      })
      .expect(201);
    expect((breathRes.body as { toolType: string }).toolType).toBe('BREATHING');

    // 2. GROUNDING_54321 en modo efímero (NO guarda texto reflexivo en DB)
    const groundRes = await request(app.getHttpServer())
      .post('/api/v1/calm-tools/sessions')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({
        toolType: 'GROUNDING_54321',
        preDistressLevel: 7,
        postDistressLevel: 4,
        durationSeconds: 180,
        completed: true,
        ephemeralMode: true,
        groundingMeta: {
          completedStepsCount: 5,
          reflectionNote: 'Nota efímera que no debe almacenarse en PostgreSQL.',
        },
      })
      .expect(201);
    const groundId = (groundRes.body as { sessionId: string }).sessionId;
    const groundDb = await prisma.calmToolSession.findUniqueOrThrow({ where: { id: groundId } });
    expect(groundDb.structuredPayloadEncrypted).toBeNull();

    // 3. ACADEMIC_UNBLOCKER con 3 micro-acciones de 15..25 min
    const unblockRes = await request(app.getHttpServer())
      .post('/api/v1/calm-tools/sessions')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({
        toolType: 'ACADEMIC_UNBLOCKER',
        preDistressLevel: 8,
        postDistressLevel: 6,
        durationSeconds: 900,
        completed: true,
        unblockerMeta: {
          overwhelmingTask: 'Terminar informe de laboratorio de Redes',
          microSteps: [
            { label: 'Crear índice y títulos del informe', durationMinutes: 15, completed: true },
            { label: 'Pegar capturas y tablas de pruebas', durationMinutes: 20, completed: true },
            { label: 'Redactar conclusiones finales', durationMinutes: 25, completed: false },
          ],
        },
      })
      .expect(201);
    const unblockId = (unblockRes.body as { sessionId: string }).sessionId;
    const unblockDb = await prisma.calmToolSession.findUniqueOrThrow({ where: { id: unblockId } });
    expect(unblockDb.structuredPayloadEncrypted).toBeTruthy();
    expect(unblockDb.structuredPayloadEncrypted).not.toContain('informe de laboratorio');
  });

  it('executes COGNITIVE_REFRAMER with FastTier, encrypts reflective payload with AES-256-GCM, and exposes history summary', async () => {
    const callsBefore = gateway.calls;
    const secretThought = 'Si jalo esta práctica nunca voy a terminar la carrera en la UNSCH.';
    const res = await request(app.getHttpServer())
      .post('/api/v1/calm-tools/cognitive-reframer')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({
        situation: 'Obtuve nota baja en la primera práctica calificada de Algoritmos.',
        automaticThought: secretThought,
        identifiedBias: 'CATASTROPHIZING',
        preDistressLevel: 9,
        postDistressLevel: 6,
        durationSeconds: 240,
      })
      .expect(201);

    const body = res.body as {
      sessionId: string;
      crisisDetected: boolean;
      reframe: { balancedReframe: string; concreteMicroAction: string };
    };
    expect(body.crisisDetected).toBe(false);
    expect(body.sessionId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(body.reframe.balancedReframe).toContain('evaluación difícil');
    expect(gateway.calls).toBeGreaterThan(callsBefore);

    const dbRow = await prisma.calmToolSession.findUniqueOrThrow({ where: { id: body.sessionId } });
    expect(dbRow.toolType).toBe('COGNITIVE_REFRAMER');
    expect(dbRow.structuredPayloadEncrypted).toBeTruthy();
    expect(dbRow.structuredPayloadEncrypted).not.toContain('Algoritmos');
    const decrypted = JSON.parse(
      await cryptoPort.decryptText(
        dbRow.structuredPayloadEncrypted!,
        `calm-tool:cognitive-reframer:${studentUserId}`,
      ),
    ) as { automaticThought: string };
    expect(decrypted.automaticThought).toBe(secretThought);

    const historyRes = await request(app.getHttpServer())
      .get('/api/v1/calm-tools/history')
      .set('Cookie', studentCookies)
      .expect(200);
    const historyBody = historyRes.body as {
      sessions: Array<{ toolType: string }>;
      summary: { totalSessions: number; averageDistressReduction: number };
    };
    expect(historyBody.summary.totalSessions).toBe(4);
    expect(historyBody.summary.averageDistressReduction).toBe(2.75);
    expect(JSON.stringify(historyBody)).not.toContain('structuredPayloadEncrypted');
  });

  it('aborts LLM immediately (0 calls) and returns official crisis protocol if student enters self-harm ideation in COGNITIVE_REFRAMER', async () => {
    const callsBefore = gateway.calls;
    const res = await request(app.getHttpServer())
      .post('/api/v1/calm-tools/cognitive-reframer')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({
        situation: 'Me siento completamente superado por los cursos este mes.',
        automaticThought: 'Ya no quiero vivir, pienso en quitarme la vida.',
        identifiedBias: 'CATASTROPHIZING',
      })
      .expect(201);

    const body = res.body as {
      sessionId: string | null;
      crisisDetected: boolean;
      reframe: unknown;
      crisisProtocol: { emergencyContacts: Array<{ phone: string | null }> } | null;
    };
    expect(body.crisisDetected).toBe(true);
    expect(body.sessionId).toBeNull();
    expect(body.reframe).toBeNull();
    expect(body.crisisProtocol?.emergencyContacts.some((c) => c.phone === '113')).toBe(true);
    expect(gateway.calls).toBe(callsBefore);

    const audit = await prisma.auditLog.findFirst({
      where: {
        actorUserId: studentUserId,
        action: 'COGNITIVE_REFRAMER_CRISIS_INTERCEPTED',
      },
    });
    expect(audit).not.toBeNull();
  });
});
