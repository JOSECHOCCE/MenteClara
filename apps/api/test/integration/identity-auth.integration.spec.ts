import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import {
  AuthSessionResponseSchema,
  ErrorEnvelopeSchema,
  PublicFacultiesResponseSchema,
} from '@campusmente/contracts';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import Redis from 'ioredis';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureAppMiddleware } from '../../src/app.factory';
import { AppModule } from '../../src/app.module';
import { RATE_LIMITER_PORT, type RateLimiterPort } from '../../src/core/ports/rate-limiter.port';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';

const DEFAULT_DOCKER_DB_URL =
  'postgresql://menteclara:menteclara_dev_password@127.0.0.1:5433/menteclara_db?schema=public';
const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';

function assertSafeDockerDatabaseUrl(): void {
  const candidate = process.env['DATABASE_URL'] ?? DEFAULT_DOCKER_DB_URL;
  const parsed = new URL(candidate);
  if (parsed.port === '5432' && process.env['ALLOW_NATIVE_5432_TESTS'] !== 'true') {
    throw new Error(
      'Seguridad: identity-auth.integration.spec bloquea puerto 5432 para no alterar PostgreSQL nativo.',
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

describe('MC-IDN-001 Identity, HttpOnly Redis Sessions, CSRF, Rate-Limit & RBAC (real HTTP + Postgres + Redis)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: Redis;
  const testRunId = randomUUID().slice(0, 8);
  const createdEmails: string[] = [];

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
    }).compile();

    app = moduleRef.createNestApplication();
    configureAppMiddleware(app);
    await app.init();
    prisma = moduleRef.get<PrismaService>(PrismaService);
  }, 20_000);

  afterAll(async () => {
    if (createdEmails.length > 0 && prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: createdEmails } },
      });
    }
    if (redis) {
      const rateKeys = await redis.keys(`mc:rl:*`);
      if (rateKeys.length > 0) {
        await redis.unlink(...rateKeys);
      }
      await redis.quit();
    }
    await app?.close();
  });

  it('returns active UNSCH faculties and schools via /api/v1/public/faculties backed by Redis cache', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    await redis.unlink('mc:cache:public:faculties:v1');

    const res1 = await request(server).get('/api/v1/public/faculties').expect(200);
    const parsed = PublicFacultiesResponseSchema.parse(res1.body);
    expect(parsed.faculties.length).toBe(9);
    const totalSchools = parsed.faculties.reduce((sum, f) => sum + f.schools.length, 0);
    expect(totalSchools).toBe(28);

    const cachedRaw = await redis.get('mc:cache:public:faculties:v1');
    expect(cachedRaw).not.toBeNull();
  });

  it('enforces CSRF, registers STUDENT with Argon2id, supports multi-session logout-all revocation in Redis', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const studentEmail = `est.idn.${testRunId}@menteclara.local`;
    createdEmails.push(studentEmail);

    const facultiesRes = await request(server).get('/api/v1/public/faculties').expect(200);
    const facultiesBody = PublicFacultiesResponseSchema.parse(facultiesRes.body);
    const isSchoolId = facultiesBody.faculties
      .flatMap((f) => f.schools)
      .find((s) => s.code === 'IS')?.id;
    expect(isSchoolId).toBeTruthy();

    // Rechazo 403 CSRF_INVALID sin cabecera X-CSRF-Token
    const noCsrfRes = await request(server)
      .post('/api/v1/auth/register')
      .send({
        email: studentEmail,
        password: 'ClaveSeguraUNSCH#2026',
        schoolId: isSchoolId,
        academicCycle: 6,
      })
      .expect(403);
    expect(ErrorEnvelopeSchema.parse(noCsrfRes.body).errorCode).toBe('CSRF_INVALID');

    // Registro con CSRF válido -> 201 + cookie HttpOnly
    const csrf1 = await fetchCsrf(server);
    const regRes = await request(server)
      .post('/api/v1/auth/register')
      .set('Cookie', csrf1.cookies.join('; '))
      .set('X-CSRF-Token', csrf1.csrfToken)
      .set('X-Forwarded-Proto', 'https')
      .send({
        email: ` ${studentEmail.toUpperCase()} `,
        password: 'ClaveSeguraUNSCH#2026',
        displayAlias: 'Estudiante Prueba IDN',
        schoolId: isSchoolId,
        academicCycle: 6,
      })
      .expect(201);

    const rawSetCookie = regRes.headers['set-cookie'];
    const setCookieHeader = Array.isArray(rawSetCookie)
      ? rawSetCookie
      : rawSetCookie
        ? [rawSetCookie]
        : [];
    const sessionCookieRaw = setCookieHeader.find((c) => c.startsWith('mc_session='));
    expect(sessionCookieRaw).toBeDefined();
    expect(sessionCookieRaw).toContain('HttpOnly');
    expect(sessionCookieRaw).toContain('SameSite=Lax');
    expect(sessionCookieRaw).toContain('Secure');

    const regAuth = AuthSessionResponseSchema.parse(regRes.body);
    expect(regAuth.user.email).toBe(studentEmail);
    expect(regAuth.user.role).toBe('STUDENT');
    expect(regAuth.user.hasActiveConsent).toBe(false);

    const storedUser = await prisma.user.findUniqueOrThrow({ where: { email: studentEmail } });
    expect(storedUser.passwordHash.startsWith('$argon2id$')).toBe(true);

    // Duplicado de email debe fallar con 409 VALIDATION_ERROR
    const csrfDup = await fetchCsrf(server);
    const dupRes = await request(server)
      .post('/api/v1/auth/register')
      .set('Cookie', csrfDup.cookies.join('; '))
      .set('X-CSRF-Token', csrfDup.csrfToken)
      .send({
        email: studentEmail,
        password: 'ClaveSeguraUNSCH#2026',
        schoolId: isSchoolId,
        academicCycle: 6,
      })
      .expect(409);
    expect(ErrorEnvelopeSchema.parse(dupRes.body).errorCode).toBe('VALIDATION_ERROR');

    // Login independiente #2 y #3 para probar logout individual vs logout-all
    const csrf2 = await fetchCsrf(server);
    const login2Res = await request(server)
      .post('/api/v1/auth/login')
      .set('Cookie', csrf2.cookies.join('; '))
      .set('X-CSRF-Token', csrf2.csrfToken)
      .send({
        email: studentEmail,
        password: 'ClaveSeguraUNSCH#2026',
      })
      .expect(200);
    const auth2 = AuthSessionResponseSchema.parse(login2Res.body);
    const csrf3 = await fetchCsrf(server);
    const login3Res = await request(server)
      .post('/api/v1/auth/login')
      .set('Cookie', csrf3.cookies.join('; '))
      .set('X-CSRF-Token', csrf3.csrfToken)
      .send({
        email: studentEmail,
        password: 'ClaveSeguraUNSCH#2026',
      })
      .expect(200);
    const auth3 = AuthSessionResponseSchema.parse(login3Res.body);

    const cookies1 = mergeCookies([], regRes.headers['set-cookie']);
    const cookies2 = mergeCookies([], login2Res.headers['set-cookie']);
    const cookies3 = mergeCookies([], login3Res.headers['set-cookie']);

    await request(server).get('/api/v1/auth/me').set('Cookie', cookies1.join('; ')).expect(200);
    await request(server).get('/api/v1/auth/me').set('Cookie', cookies2.join('; ')).expect(200);

    // Simular expiración/pérdida del índice mc:user_sess:{userId}: /auth/me debe restaurar membresía y TTL
    const userSessKey = `mc:user_sess:${auth2.user.id}`;
    await redis.expire(userSessKey, 5);
    await redis.unlink(userSessKey);
    await request(server).get('/api/v1/auth/me').set('Cookie', cookies1.join('; ')).expect(200);
    await request(server).get('/api/v1/auth/me').set('Cookie', cookies2.join('; ')).expect(200);
    expect(await redis.ttl(userSessKey)).toBeGreaterThan(600_000);
    expect((await redis.smembers(userSessKey)).length).toBeGreaterThanOrEqual(2);

    // Logout individual de sesión #3 deja intacta sesión #2
    await request(server)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookies3.join('; '))
      .set('X-CSRF-Token', auth3.csrfToken)
      .expect(200);
    await request(server).get('/api/v1/auth/me').set('Cookie', cookies3.join('; ')).expect(401);
    await request(server).get('/api/v1/auth/me').set('Cookie', cookies2.join('; ')).expect(200);

    // logout-all sin CSRF debe fallar 403
    await request(server)
      .post('/api/v1/auth/logout-all')
      .set('Cookie', cookies2.join('; '))
      .expect(403);

    // logout-all con CSRF válido revoca TODAS las sesiones en Redis al instante
    await request(server)
      .post('/api/v1/auth/logout-all')
      .set('Cookie', cookies2.join('; '))
      .set('X-CSRF-Token', auth2.csrfToken)
      .expect(200);

    const afterRevoke1 = await request(server)
      .get('/api/v1/auth/me')
      .set('Cookie', cookies1.join('; '))
      .expect(401);
    expect(ErrorEnvelopeSchema.parse(afterRevoke1.body).errorCode).toBe('UNAUTHENTICATED');

    const afterRevoke2 = await request(server)
      .get('/api/v1/auth/me')
      .set('Cookie', cookies2.join('; '))
      .expect(401);
    expect(ErrorEnvelopeSchema.parse(afterRevoke2.body).errorCode).toBe('UNAUTHENTICATED');

    // Cookie mc_session revocada enviada a GET /auth/csrf: limpia cookie vieja y emite mc_csrf_sid válido
    const csrfAfterRevokeRes = await request(server)
      .get('/api/v1/auth/csrf')
      .set('Cookie', cookies2.join('; '))
      .expect(200);
    const csrfAfterCookies = Array.isArray(csrfAfterRevokeRes.headers['set-cookie'])
      ? csrfAfterRevokeRes.headers['set-cookie']
      : csrfAfterRevokeRes.headers['set-cookie']
        ? [csrfAfterRevokeRes.headers['set-cookie']]
        : [];
    expect(csrfAfterCookies.some((c) => c.startsWith('mc_session=;'))).toBe(true);
    const preCsrfPair = csrfAfterCookies
      .find((c) => c.startsWith('mc_csrf_sid='))
      ?.split(';')[0]
      ?.trim();
    expect(preCsrfPair).toBeTruthy();
    const staleMixedCookies = [...cookies2, preCsrfPair as string];
    const freshPreCsrfToken = (csrfAfterRevokeRes.body as { csrfToken: string }).csrfToken;

    // Aún conservando mc_session revocada, un X-CSRF-Token inválido sigue rechazando 403 CSRF_INVALID
    const badMixedCsrfRes = await request(server)
      .post('/api/v1/auth/login')
      .set('Cookie', staleMixedCookies.join('; '))
      .set('X-CSRF-Token', 'invalid-csrf-token-mixed')
      .send({
        email: studentEmail,
        password: 'ClaveSeguraUNSCH#2026',
      })
      .expect(403);
    expect(ErrorEnvelopeSchema.parse(badMixedCsrfRes.body).errorCode).toBe('CSRF_INVALID');

    // Con mc_csrf_sid + X-CSRF-Token válido, POST /auth/login hace fallback limpio pese a mc_session obsoleta
    const reloginRes = await request(server)
      .post('/api/v1/auth/login')
      .set('Cookie', staleMixedCookies.join('; '))
      .set('X-CSRF-Token', freshPreCsrfToken)
      .send({
        email: studentEmail,
        password: 'ClaveSeguraUNSCH#2026',
      })
      .expect(200);
    const reloginAuth = AuthSessionResponseSchema.parse(reloginRes.body);
    const reloginCookies = mergeCookies([], reloginRes.headers['set-cookie']);
    await request(server)
      .post('/api/v1/auth/logout')
      .set('Cookie', reloginCookies.join('; '))
      .set('X-CSRF-Token', reloginAuth.csrfToken)
      .expect(200);
  });

  it('blocks login with 429 RATE_LIMIT_EXCEEDED after 5 consecutive failures in 15 minutes', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const bruteEmail = `bruteforce.${testRunId}@menteclara.local`;

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const csrf = await fetchCsrf(server);
      const res = await request(server)
        .post('/api/v1/auth/login')
        .set('Cookie', csrf.cookies.join('; '))
        .set('X-CSRF-Token', csrf.csrfToken)
        .set('X-Forwarded-For', `10.20.30.${attempt}`)
        .send({ email: bruteEmail, password: 'WrongPassword123!' })
        .expect(401);
      expect(ErrorEnvelopeSchema.parse(res.body).errorCode).toBe('UNAUTHENTICATED');
    }

    const csrf6 = await fetchCsrf(server);
    const blockedRes = await request(server)
      .post('/api/v1/auth/login')
      .set('Cookie', csrf6.cookies.join('; '))
      .set('X-CSRF-Token', csrf6.csrfToken)
      .set('X-Forwarded-For', '10.20.30.99')
      .send({ email: bruteEmail, password: 'WrongPassword123!' })
      .expect(429);

    expect(ErrorEnvelopeSchema.parse(blockedRes.body).errorCode).toBe('RATE_LIMIT_EXCEEDED');
    expect(Number(blockedRes.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('enforces 3-role RBAC and revokes active Redis session immediately when ADMIN suspends account', async () => {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const studentEmail = `suspend.${testRunId}@menteclara.local`;
    const newPsychEmail = `psico.${testRunId}@menteclara.local`;
    createdEmails.push(studentEmail, newPsychEmail);

    const facultiesRes = await request(server).get('/api/v1/public/faculties').expect(200);
    const isSchoolId = PublicFacultiesResponseSchema.parse(facultiesRes.body)
      .faculties.flatMap((f) => f.schools)
      .find((s) => s.code === 'IS')!.id;

    // Registrar y mantener sesión estudiante
    const csrfStudent = await fetchCsrf(server);
    const regStudentRes = await request(server)
      .post('/api/v1/auth/register')
      .set('Cookie', csrfStudent.cookies.join('; '))
      .set('X-CSRF-Token', csrfStudent.csrfToken)
      .send({
        email: studentEmail,
        password: 'ClaveEstudiante#2026',
        schoolId: isSchoolId,
        academicCycle: 4,
      })
      .expect(201);
    const studentAuth = AuthSessionResponseSchema.parse(regStudentRes.body);
    const studentCookies = mergeCookies([], regStudentRes.headers['set-cookie']);

    // Estudiante intenta listar /api/v1/admin/users -> 403 INSUFFICIENT_ROLE
    const studentAdminRes = await request(server)
      .get('/api/v1/admin/users')
      .set('Cookie', studentCookies.join('; '))
      .expect(403);
    expect(ErrorEnvelopeSchema.parse(studentAdminRes.body).errorCode).toBe('INSUFFICIENT_ROLE');

    // Psicólogo seed intenta listar /api/v1/admin/users -> 403 INSUFFICIENT_ROLE
    const csrfPsych = await fetchCsrf(server);
    const loginPsychRes = await request(server)
      .post('/api/v1/auth/login')
      .set('Cookie', csrfPsych.cookies.join('; '))
      .set('X-CSRF-Token', csrfPsych.csrfToken)
      .send({
        email: 'psicologo.unsch@menteclara.local',
        password: process.env['SEED_DEMO_PASSWORD'] ?? 'MenteClara#UNSCH2026',
      })
      .expect(200);
    const psychCookies = mergeCookies([], loginPsychRes.headers['set-cookie']);
    const psychAdminRes = await request(server)
      .get('/api/v1/admin/users')
      .set('Cookie', psychCookies.join('; '))
      .expect(403);
    expect(ErrorEnvelopeSchema.parse(psychAdminRes.body).errorCode).toBe('INSUFFICIENT_ROLE');

    // Admin seed inicia sesión
    const csrfAdmin = await fetchCsrf(server);
    const loginAdminRes = await request(server)
      .post('/api/v1/auth/login')
      .set('Cookie', csrfAdmin.cookies.join('; '))
      .set('X-CSRF-Token', csrfAdmin.csrfToken)
      .send({
        email: 'admin.unsch@menteclara.local',
        password: process.env['SEED_DEMO_PASSWORD'] ?? 'MenteClara#UNSCH2026',
      })
      .expect(200);
    const adminAuth = AuthSessionResponseSchema.parse(loginAdminRes.body);
    const adminCookies = mergeCookies([], loginAdminRes.headers['set-cookie']);

    // Admin crea cuenta PSYCHOLOGIST (RF-ADM-02)
    await request(server)
      .post('/api/v1/admin/users')
      .set('Cookie', adminCookies.join('; '))
      .set('X-CSRF-Token', adminAuth.csrfToken)
      .send({
        email: newPsychEmail,
        password: 'ClavePsicoUNSCH#2026',
        role: 'PSYCHOLOGIST',
        displayAlias: 'Psicóloga Sede Central',
      })
      .expect(201);

    // Admin lista usuarios sin exponer indicadores clínicos
    const listRes = await request(server)
      .get('/api/v1/admin/users')
      .set('Cookie', adminCookies.join('; '))
      .expect(200);
    const usersPayload = listRes.body as { users: Array<Record<string, unknown>> };
    const listedTarget = usersPayload.users.find((u) => u['email'] === studentEmail);
    expect(listedTarget).toBeDefined();
    expect('screenings' in (listedTarget ?? {})).toBe(false);
    expect('crisisEvents' in (listedTarget ?? {})).toBe(false);

    // Admin suspende al estudiante -> revoca inmediatamente sesión en Redis
    await request(server)
      .patch(`/api/v1/admin/users/${studentAuth.user.id}`)
      .set('Cookie', adminCookies.join('; '))
      .set('X-CSRF-Token', adminAuth.csrfToken)
      .send({ status: 'SUSPENDED' })
      .expect(200);

    const revokedStudentMe = await request(server)
      .get('/api/v1/auth/me')
      .set('Cookie', studentCookies.join('; '))
      .expect(401);
    expect(ErrorEnvelopeSchema.parse(revokedStudentMe.body).errorCode).toBe('UNAUTHENTICATED');

    // Cuenta suspendida tampoco puede iniciar nueva sesión
    const csrfSuspended = await fetchCsrf(server);
    const suspendedLogin = await request(server)
      .post('/api/v1/auth/login')
      .set('Cookie', csrfSuspended.cookies.join('; '))
      .set('X-CSRF-Token', csrfSuspended.csrfToken)
      .send({
        email: studentEmail,
        password: 'ClaveEstudiante#2026',
      })
      .expect(401);
    expect(ErrorEnvelopeSchema.parse(suspendedLogin.body).errorCode).toBe('UNAUTHENTICATED');

    // Verificar registro en audit_logs con ipHash HMAC
    const auditEvent = await prisma.auditLog.findFirst({
      where: {
        action: 'ADMIN_USER_STATUS_UPDATED',
        resourceId: studentAuth.user.id,
      },
      orderBy: { createdAt: 'desc' },
    });
    expect(auditEvent).not.toBeNull();
    expect(auditEvent?.ipHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('enforces atomic sliding-window rate limit under concurrent burst in Redis', async () => {
    const rateLimiter = app.get<RateLimiterPort>(RATE_LIMITER_PORT);
    const outcomes = await Promise.all(
      Array.from({ length: 8 }, () =>
        rateLimiter.consume('test_burst', `subj-${testRunId}`, 3, 60),
      ),
    );

    expect(outcomes.filter((o) => o.allowed)).toHaveLength(3);
    expect(outcomes.filter((o) => !o.allowed)).toHaveLength(5);
  });
});
