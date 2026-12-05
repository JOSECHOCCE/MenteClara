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
  shiftCalendarDate,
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
      'Seguridad: checkins-trends.integration.spec bloquea puerto 5432 para no alterar PostgreSQL nativo.',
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

describe('MC-DOM-002 Daily Check-in Upsert (America/Lima), Encrypted Note & Trends/Alerts (real DB + Redis)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cryptoPort: CryptoPort;

  const runId = randomUUID().slice(0, 8);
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
        email: `mc.dom002.stu.${runId}@unsch.edu.pe`,
        passwordHash: pwHash,
        displayAlias: 'Estudiante Checkin',
        role: 'STUDENT',
        status: 'ACTIVE',
        schoolId: school.id,
        academicCycle: 4,
      },
    });
    studentUserId = stu.id;

    const adm = await prisma.user.create({
      data: {
        email: `mc.dom002.adm.${runId}@unsch.edu.pe`,
        passwordHash: pwHash,
        displayAlias: 'Admin Checkin',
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
        await prisma.dailyCheckin.deleteMany({ where: { userId: { in: ids } } });
        await prisma.auditLog.deleteMany({ where: { actorUserId: { in: ids } } });
        await prisma.user.deleteMany({ where: { id: { in: ids } } });
      }
    }
    await app?.close();
  });

  it('blocks ADMIN with 403 CLINICAL_PRIVACY_VIOLATION on /api/v1/checkins/trends', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/checkins/trends?window=7d')
      .set('Cookie', adminCookies)
      .expect(403);
    expect((res.body as { errorCode: string }).errorCode).toBe('CLINICAL_PRIVACY_VIOLATION');
  });

  it('performs idempotent same-day America/Lima upsert with AES-256-GCM encrypted note and accurate streak + deteriorationAlert', async () => {
    const todayLima = formatLimaCalendarDate(new Date());

    // Sembrar 1 punto fuera de 7d pero dentro de 30d (D-10) + 1 saludable (D-4) + 3 críticos (D-3..D-1)
    const seededDays = [
      { offset: -10, mood: 5, sleep: 5, load: 5 },
      { offset: -4, mood: 4, sleep: 4, load: 4 },
      { offset: -3, mood: 2, sleep: 3, load: 3 },
      { offset: -2, mood: 2, sleep: 2, load: 2 },
      { offset: -1, mood: 1, sleep: 2, load: 2 },
    ];
    for (const day of seededDays) {
      await prisma.dailyCheckin.create({
        data: {
          userId: studentUserId,
          checkinDate: parseCalendarDateUtc(shiftCalendarDate(todayLima, day.offset)),
          moodScore: day.mood,
          sleepScore: day.sleep,
          academicLoadScore: day.load,
        },
      });
    }

    // Antes de registrar el 4to día crítico hoy, la alerta debe ser false (solo 3 consecutivos)
    const beforeTodayRes = await request(app.getHttpServer())
      .get('/api/v1/checkins/trends?window=7d')
      .set('Cookie', studentCookies)
      .expect(200);
    const beforeBody = beforeTodayRes.body as {
      currentStreakDays: number;
      deteriorationAlert: { triggered: boolean; consecutiveCriticalDays: number };
    };
    expect(beforeBody.currentStreakDays).toBe(4);
    expect(beforeBody.deteriorationAlert.triggered).toBe(false);
    expect(beforeBody.deteriorationAlert.consecutiveCriticalDays).toBe(3);

    // 1er envío de hoy: nota cifrada con mood=2 (completa 4 días críticos seguidos)
    const firstRes = await request(app.getHttpServer())
      .post('/api/v1/checkins')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({
        moodScore: 2,
        sleepScore: 2,
        academicLoadScore: 2,
        shortNote: 'Amanecida previa al examen de Estadística.',
      })
      .expect(200);
    const firstId = (firstRes.body as { checkinId: string; checkinDate: string }).checkinId;
    expect((firstRes.body as { checkinDate: string }).checkinDate).toBe(todayLima);

    // 2do envío el mismo día (upsert idempotente: mismo registro, nota actualizada y cifrada)
    const updatedNote = 'Me sentí más cansado por la tarde tras laboratorio.';
    const secondRes = await request(app.getHttpServer())
      .post('/api/v1/checkins')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({
        moodScore: 1,
        sleepScore: 2,
        academicLoadScore: 2,
        shortNote: updatedNote,
      })
      .expect(200);
    expect((secondRes.body as { checkinId: string }).checkinId).toBe(firstId);

    const totalTodayRows = await prisma.dailyCheckin.count({
      where: { userId: studentUserId, checkinDate: parseCalendarDateUtc(todayLima) },
    });
    expect(totalTodayRows).toBe(1);

    const dbRow = await prisma.dailyCheckin.findUniqueOrThrow({ where: { id: firstId } });
    expect(dbRow.moodScore).toBe(1);
    expect(dbRow.shortNoteEncrypted).toBeTruthy();
    expect(dbRow.shortNoteEncrypted).not.toContain('laboratorio');
    const decryptedNote = await cryptoPort.decryptText(
      dbRow.shortNoteEncrypted!,
      `checkin:note:${studentUserId}`,
    );
    expect(decryptedNote).toBe(updatedNote);

    // Ahora GET /api/v1/checkins/trends?window=7d debe reportar racha = 5, promedios 7d exactos y deteriorationAlert = true
    const afterTodayRes = await request(app.getHttpServer())
      .get('/api/v1/checkins/trends?window=7d')
      .set('Cookie', studentCookies)
      .expect(200);
    const afterBody = afterTodayRes.body as {
      currentStreakDays: number;
      longestStreakDays: number;
      averages: { mood: number; sleep: number; academicLoad: number };
      series: Array<{ checkinDate: string }>;
      deteriorationAlert: { triggered: boolean; consecutiveCriticalDays: number };
    };
    expect(afterBody.currentStreakDays).toBe(5);
    expect(afterBody.longestStreakDays).toBe(5);
    expect(afterBody.series).toHaveLength(5);
    expect(afterBody.averages).toEqual({ mood: 2, sleep: 2.6, academicLoad: 2.6 });
    expect(afterBody.deteriorationAlert.triggered).toBe(true);
    expect(afterBody.deteriorationAlert.consecutiveCriticalDays).toBe(4);
    expect(JSON.stringify(afterBody)).not.toContain('shortNoteEncrypted');

    // GET /api/v1/checkins/trends?window=30d incluye el punto D-10 con sus promedios exactos de 30d
    const window30Res = await request(app.getHttpServer())
      .get('/api/v1/checkins/trends?window=30d')
      .set('Cookie', studentCookies)
      .expect(200);
    const window30Body = window30Res.body as {
      window: string;
      currentStreakDays: number;
      longestStreakDays: number;
      averages: { mood: number; sleep: number; academicLoad: number };
      series: Array<{ checkinDate: string }>;
      deteriorationAlert: { triggered: boolean; consecutiveCriticalDays: number };
    };
    expect(window30Body.window).toBe('30d');
    expect(window30Body.series).toHaveLength(6);
    expect(window30Body.currentStreakDays).toBe(5);
    expect(window30Body.longestStreakDays).toBe(5);
    expect(window30Body.averages).toEqual({ mood: 2.5, sleep: 3, academicLoad: 3 });
    expect(window30Body.deteriorationAlert.triggered).toBe(true);
  });

  it('detects self-harm ideation in check-in shortNote and returns official crisis protocol', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/checkins')
      .set('Cookie', studentCookies)
      .set('X-CSRF-Token', studentCsrf)
      .send({
        moodScore: 1,
        sleepScore: 1,
        academicLoadScore: 1,
        shortNote: 'Ya no quiero vivir, pienso en hacerme daño.',
      })
      .expect(200);

    const body = res.body as {
      crisisDetected: boolean;
      crisisProtocol: { emergencyContacts: Array<{ phone: string | null }> } | null;
    };
    expect(body.crisisDetected).toBe(true);
    expect(body.crisisProtocol?.emergencyContacts.some((c) => c.phone === '113')).toBe(true);
  });
});
