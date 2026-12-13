import { expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import api from '../src/worker';

it.runIf(process.env.MC_LOCAL_DB)(
  'registers, screens, shares and closes a pass in a rolled-back local transaction',
  async () => {
    const connectionString = process.env.MC_LOCAL_DB!;
    if (new URL(connectionString).hostname !== '127.0.0.1') throw Error('Local only');
    const db = new Client({ connectionString });
    await db.connect();
    const query = db.query.bind(db);
    await query('BEGIN');
    try {
      await query(
        'CREATE TEMP TABLE worker_request_limits(bucket char(64) PRIMARY KEY,hits int,expires_at timestamptz)',
      );
      const schoolId = (await query('SELECT id FROM schools WHERE is_active LIMIT 1')).rows[0].id;
      vi.spyOn(Client.prototype, 'connect').mockImplementation(async () => undefined);
      vi.spyOn(Client.prototype, 'end').mockImplementation(async () => undefined);
      const boundaries: Record<string, string> = {
        BEGIN: 'SAVEPOINT req',
        COMMIT: 'RELEASE SAVEPOINT req',
        ROLLBACK: 'ROLLBACK TO SAVEPOINT req',
      };
      vi.spyOn(Client.prototype, 'query').mockImplementation((async (
        sql: string,
        args: unknown[],
      ) => {
        try {
          return await query(boundaries[sql] ?? sql, args);
        } catch (e) {
          console.error((e as Error).message);
          throw e;
        }
      }) as typeof db.query);
      const send = vi.fn(async (_id: string) => {});
      const metrics = vi.spyOn(console, 'log').mockImplementation(() => {});
      const run = vi.fn(async (_model: string, _payload: unknown) => ({
        response: 'ACADEMIC_UNBLOCKER',
      }));
      const env = {
        APP_DB: { connectionString },
        MC_MASTER_KEY: randomUUID() + randomUUID(),
        AI: { run },
        ANALYSIS_QUEUE: { send },
        BREVO_API_KEY: 'mock',
        BREVO_FROM: 'no-reply@example.test',
        APP_URL: 'https://demo.test',
      };
      function browser() {
        let cookie = '',
          csrf = '';
        return async (path: string, body?: unknown, status?: number) => {
          const res = await api.fetch(
            new Request('https://demo.test/api/v1/' + path, {
              headers: { cookie, 'x-csrf-token': csrf, 'content-type': 'application/json' },
              ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
            }),
            env,
          );
          const data = await res.json();
          expect(
            status ? res.status === status : res.ok,
            path + ' ' + res.status + ' ' + (data.errorCode ?? ''),
          ).toBe(true);
          if (data.csrfToken) csrf = data.csrfToken;
          const set = res.headers.get('set-cookie');
          if (set) cookie = set.split(';')[0];
          return data;
        };
      }
      const student = browser(),
        pro = browser();
      const password = randomUUID();
      const email = randomUUID() + '@example.test';
      await student('auth/me', undefined, 401);
      await student('auth/register', { email, password, schoolId, academicCycle: 3 }, 403);
      await student('auth/csrf');
      const { user } = await student('auth/register', {
        email,
        password,
        schoolId,
        academicCycle: 3,
      });
      await student('screenings', undefined, 403);
      await student('psychologist/passes/resolve', { shortCode: 'ABC123' }, 403);
      await student('consents/accept', {
        acceptedScreening: true,
        acceptedAiProcessing: true,
        acceptedAnonymizedStats: false,
      });
      const zero = (n: number) => Array(n).fill(0);
      const { screeningId } = await student('screenings', {
        gad7: zero(7),
        phq9: zero(9),
        burnoutUnsch: zero(5),
        sleepBrief: zero(4),
        safetyDirectConfirmation: 0,
      });
      expect(send).toHaveBeenCalledWith(screeningId);
      const batch = { messages: [{ body: screeningId }] };
      for (let i = 0; i < 3; i++) {
        run.mockRejectedValueOnce(new Error('Provider unavailable'));
        await expect(api.queue(batch, env)).rejects.toThrow('AI_UNAVAILABLE');
      }
      await expect(
        api.queue({ messages: [{ body: screeningId, attempts: 2 }] }, env),
      ).rejects.toThrow('AI_CIRCUIT_OPEN');
      expect(run).toHaveBeenCalledTimes(3);
      expect((await student('screenings/' + screeningId)).status).toBe('AI_FALLBACK');
      await query(
        "UPDATE worker_request_limits SET expires_at=now()-interval '1 second' WHERE bucket='workers-ai:analysis'",
      );
      run.mockClear();
      await api.queue(batch, env);
      expect(
        (await query("SELECT hits FROM worker_request_limits WHERE bucket='workers-ai:analysis'"))
          .rows[0].hits,
      ).toBe(0);
      await api.queue(batch, env);
      expect(run).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(run.mock.calls)).not.toContain(screeningId);
      expect((await student('screenings/' + screeningId)).aiReport.recommendedTools[0]).toBe(
        'ACADEMIC_UNBLOCKER',
      );
      const events = metrics.mock.calls.map(([event]) => event);
      expect(events).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            event: 'api_request',
            status: 401,
            duration_ms: expect.any(Number),
          }),
          expect.objectContaining({
            event: 'analysis',
            outcome: 'circuit_open',
            attempt: 2,
            retries_exhausted: true,
          }),
          expect.objectContaining({ event: 'analysis', outcome: 'ai_unavailable', attempt: 1 }),
          expect.objectContaining({ event: 'analysis', outcome: 'completed' }),
          expect.objectContaining({ event: 'analysis', outcome: 'skipped' }),
        ]),
      );
      const logged = JSON.stringify(metrics.mock.calls);
      for (const value of [
        user.id,
        screeningId,
        email,
        password,
        'ACADEMIC_UNBLOCKER',
        'mc_session',
        'csrfToken',
      ]) {
        expect(logged).not.toContain(value);
      }
      await student('checkins', { moodScore: 4, sleepScore: 3, academicLoadScore: 2 });
      await student('calm-tools/sessions', { toolType: 'BREATHING', screeningId });
      const { shortCode, passId } = await student('context-passes', { screeningId });
      const proEmail = randomUUID() + '@example.test';
      await query(
        `INSERT INTO users(id,email,password_hash,role,display_alias,updated_at)
      SELECT gen_random_uuid(),$1,password_hash,'PSYCHOLOGIST','Professional',now() FROM users WHERE id=$2`,
        [proEmail, user.id],
      );
      await pro('auth/csrf');
      await pro('auth/login', { email: proEmail, password });
      await pro('psychologist/passes/resolve', { shortCode });
      await pro('psychologist/passes/' + passId + '/attend', {});
      expect((await student('context-passes/active')).pass.status).toBe('ATTENDED');
      const answers = { gad7: zero(7), phq9: zero(9), burnoutUnsch: zero(5), sleepBrief: zero(4) };
      await student('screenings', { ...answers, safetyDirectConfirmation: 1 });
      expect(send).toHaveBeenCalledTimes(1);
      const other = await student('screenings', { ...answers, safetyDirectConfirmation: 0 });
      await student('consents/revoke', {});
      await api.queue({ messages: [{ body: other.screeningId }] }, env);
      expect(run).toHaveBeenCalledTimes(1);
      await student('auth/logout', {});
      await student('auth/me', undefined, 401);
      let token = '';
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (_, init) => {
        token = JSON.parse(String(init?.body)).textContent.split('#token=')[1];
        return Response.json({});
      });
      const reset = browser();
      await reset('auth/csrf');
      await reset('auth/password-reset/request', { email });
      const change = { token, password: randomUUID() };
      await reset('auth/password-reset/confirm', change);
      await reset('auth/password-reset/confirm', change, 400);
      await reset('auth/login', { email, password: change.password });
    } finally {
      vi.restoreAllMocks();
      await query('ROLLBACK');
      await db.end();
    }
  },
  20000,
);
