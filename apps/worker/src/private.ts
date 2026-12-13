import { Client } from 'pg';
import type { AnalysisEnv } from './analysis';
import { ZodError } from 'zod';
import { LoginRequestSchema } from '@campusmente/contracts';
import {
  context,
  equal,
  fail,
  json,
  RequestFailure,
  token,
  type Context,
  type Role,
} from './runtime';
import { cookie, current, identity, openSession, recovery, type Mail } from './identity';
import { passes } from './passes';
import { screening } from './screening';
import { wellness } from './wellness';

export type PrivateEnv = Mail & AnalysisEnv & { MC_MASTER_KEY?: string };

async function limit(db: Client, key: string, max: number, seconds: number) {
  const result = await db.query(
    `INSERT INTO worker_request_limits AS r(bucket,hits,expires_at)
    VALUES($1,1,now()+$2::int*interval '1 second') ON CONFLICT(bucket) DO UPDATE SET
    hits=CASE WHEN r.expires_at<=now() THEN 1 ELSE r.hits+1 END,
    expires_at=CASE WHEN r.expires_at<=now() THEN excluded.expires_at ELSE r.expires_at END
    RETURNING hits`,
    [key, seconds],
  );
  if (result.rows[0].hits > max)
    fail(429, 'RATE_LIMIT_EXCEEDED', 'Espera antes de volver a intentar.');
}

async function dispatch(
  ctx: Context,
  actor: { userId: string; role: Role },
  mail: PrivateEnv,
  queue: (task: () => Promise<void>) => void,
) {
  const { db, request, path } = ctx;
  const post = request.method === 'POST';
  const cookies = new Map(
    (request.headers.get('cookie') ?? '')
      .split(/; */)
      .map((s) => s.split('=', 2) as [string, string]),
  );
  const raw = cookies.get('mc_session') || '';
  const sessionHash = ctx.hash(raw);
  const session =
    raw &&
    (
      await db.query(
        `SELECT u.id,u.role,s.csrf_secret_hash FROM sessions s
    JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.revoked_at IS NULL
    AND s.expires_at>now() AND u.status='ACTIVE' AND u.role IN ('STUDENT','PSYCHOLOGIST')
    FOR UPDATE OF u,s`,
        [sessionHash],
      )
    ).rows[0];
  const csrf = ctx.hmac(raw, 'csrf');
  if (session && equal(session.csrf_secret_hash, ctx.hash(csrf))) {
    actor.userId = session.id;
    actor.role = session.role;
  }
  if (!post && path === '/api/v1/auth/csrf') {
    if (actor.userId) return json({ csrfToken: csrf });
    const sid = Date.now() + '.' + token();
    const response = json({ csrfToken: ctx.hmac(sid, 'prelogin') });
    response.headers.append('Set-Cookie', cookie('mc_csrf_sid', sid, 3600));
    if (raw) response.headers.append('Set-Cookie', cookie('mc_session', '', 0));
    return response;
  }
  const register = path === '/api/v1/auth/register';
  const login = post && (register || path === '/api/v1/auth/login');
  const reset =
    post &&
    ['/api/v1/auth/password-reset/request', '/api/v1/auth/password-reset/confirm'].includes(path);
  if (!actor.userId && !login && !reset) fail(401, 'UNAUTHENTICATED', 'Inicia sesión.');
  if (post) {
    const sid = cookies.get('mc_csrf_sid') || '';
    const age = Date.now() - Number(sid.split('.')[0]);
    const expected = actor.userId
      ? csrf
      : sid && age >= 0 && age < 3600000
        ? ctx.hmac(sid, 'prelogin')
        : '';
    if (!expected || !equal(expected, request.headers.get('x-csrf-token') || '')) {
      fail(403, 'CSRF_INVALID', 'Actualiza la sesión.');
    }
  }
  if (login) return openSession(ctx, register);
  if (reset) return recovery(ctx, mail, queue);
  if (path.startsWith('/api/v1/auth/') || path.startsWith('/api/v1/consents/'))
    return identity(ctx, sessionHash);
  const professional = path.startsWith('/api/v1/psychologist/');
  if (professional !== (actor.role === 'PSYCHOLOGIST'))
    fail(403, 'INSUFFICIENT_ROLE', 'Acceso no permitido.');
  if (!professional && !(await current(ctx)).hasActiveConsent)
    fail(403, 'CONSENT_REQUIRED', 'Confirma tu consentimiento.');
  const enqueue = (id: string) => {
    const producer = mail.ANALYSIS_QUEUE;
    if (producer && mail.AI)
      queue(async () => {
        await producer.send(id).catch(() => console.warn({ event: 'analysis_enqueue_failed' }));
      });
  };
  return (
    (await passes(ctx)) ??
    (await screening(ctx, enqueue)) ??
    (await wellness(ctx)) ??
    fail(404, 'VALIDATION_ERROR', 'Ruta no disponible.')
  );
}

export async function privateApi(
  request: Request,
  connectionString: string,
  secret: string,
  mail: PrivateEnv,
  execution?: { waitUntil(task: Promise<void>): void },
) {
  const db = new Client({ connectionString, connectionTimeoutMillis: 5000, query_timeout: 10000 });
  const actor = { userId: '', role: 'STUDENT' as Role };
  let ctx: Context | undefined;
  let transaction = false;
  try {
    if (!['GET', 'POST'].includes(request.method))
      fail(405, 'VALIDATION_ERROR', 'Método no permitido.');
    if (request.headers.get('sec-fetch-site') === 'cross-site')
      fail(403, 'CSRF_INVALID', 'Origen inválido.');
    const reader = request.body?.getReader();
    let body = '';
    if (reader) {
      const decoder = new TextDecoder();
      let size = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if ((size += value.byteLength) > 65536)
          fail(413, 'VALIDATION_ERROR', 'Solicitud demasiado grande.');
        body += decoder.decode(value, { stream: true });
      }
      body += decoder.decode();
    }
    ctx = context(db, request, body ? JSON.parse(body) : {}, secret, actor, (...args) =>
      limit(db, ...args),
    );
    await db.connect();
    // Count failed attempts independently of business transaction rollbacks.
    if (request.method === 'POST') {
      if (ctx.path === '/api/v1/auth/login') {
        await ctx.limit('login', 30, 900);
        await limit(db, ctx.hmac(LoginRequestSchema.parse(ctx.body).email, 'login'), 10, 900);
      }
      if (ctx.path === '/api/v1/auth/register') await ctx.limit('register', 30, 3600);
      if (ctx.path.startsWith('/api/v1/auth/password-reset/')) await ctx.limit('reset', 5, 900);
      if (ctx.path === '/api/v1/auth/professional/password') await ctx.limit('password', 5, 600);
      if (ctx.path === '/api/v1/psychologist/passes/resolve') await ctx.limit('resolve', 10, 60);
    }
    await db.query('BEGIN');
    transaction = true;
    const tasks: Array<() => Promise<void>> = [];
    const response = await dispatch(ctx, actor, mail, (t) => tasks.push(t));
    await db.query('COMMIT');
    transaction = false;
    for (const task of tasks) {
      if (execution) execution.waitUntil(task());
      else await task();
    }
    return response;
  } catch (error) {
    if (transaction) {
      await db.query('ROLLBACK').catch(() => undefined);
      await ctx?.replayDenied().catch(() => undefined);
    }
    const e =
      error instanceof RequestFailure
        ? error
        : error instanceof ZodError || error instanceof SyntaxError
          ? new RequestFailure(400, 'VALIDATION_ERROR', 'Revisa los datos.')
          : new RequestFailure(503, 'INTERNAL_ERROR', 'Servicio temporalmente no disponible.');
    return json(
      {
        statusCode: e.status,
        errorCode: e.code,
        message: e.message,
        requestId: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
      },
      e.status,
    );
  } finally {
    await db.end().catch(() => undefined);
  }
}
