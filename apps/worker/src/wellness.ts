import {
  CalmToolHistoryQuerySchema,
  CheckinTrendsQuerySchema,
  CognitiveReframerRequestSchema,
  CreateCalmToolSessionRequestSchema,
  UpsertDailyCheckinRequestSchema,
  type CalmToolHistoryItem,
  type CheckinTrendPoint,
  type CheckinWindow,
  type CreateCalmToolSessionRequest,
} from '@campusmente/contracts';
import {
  buildDeterministicCognitiveReframerFallback,
  computeCalmToolHistorySummary,
} from '../../api/src/modules/calm-tools/domain/cognitive-reframer.helper';
import {
  computeCheckinTrends,
  formatLimaCalendarDate,
  shiftCalendarDate,
} from '../../api/src/modules/checkins/domain/checkin-trends.engine';
import {
  CRISIS_CONTAINMENT_PROTOCOL,
  evaluateCrisisFirewall,
} from '../../api/src/modules/screening/domain/crisis-firewall';
import { sanitizeStudentFreeText } from '../../api/src/modules/screening/domain/screening-narrative.helper';
import { type Context, fail, json } from './runtime';

const sessionProjection = `id AS "sessionId", tool_type AS "toolType", screening_id AS "screeningId",
  pre_distress_level AS "preDistressLevel", post_distress_level AS "postDistressLevel",
  completed, duration_seconds AS "durationSeconds", created_at AS "createdAt",
  (structured_payload_encrypted IS NOT NULL) AS "hasEncryptedPayload"`;

const checkinProjection = `id AS "checkinId", checkin_date::text AS "checkinDate",
  mood_score AS "moodScore", sleep_score AS "sleepScore", academic_load_score AS "academicLoadScore",
  (short_note_encrypted IS NOT NULL) AS "hasEncryptedNote", created_at AS "createdAt"`;

const iso = (date: Date | string) => new Date(date).toISOString();
const distressDelta = (pre: number | null, post: number | null) =>
  pre === null || post === null ? null : pre - post;
const crisisInText = (freeText: string) =>
  evaluateCrisisFirewall({
    phq9Item9: 0,
    safetyDirectConfirmation: 0,
    freeText,
  }).triggered;

async function requireScreeningOwnership(ctx: Context, screeningId?: string | null) {
  if (!screeningId) return;
  const result = await ctx.db.query('SELECT id FROM screenings WHERE id = $1 AND user_id = $2', [
    screeningId,
    ctx.userId,
  ]);
  if (result.rowCount !== 1)
    fail(404, 'SCREENING_NOT_FOUND', 'Tamizaje asociado no encontrado para el estudiante.');
}

async function persistSession(
  ctx: Context,
  data: CreateCalmToolSessionRequest,
  encrypted: string | null,
) {
  const result = await ctx.db.query<{ sessionId: string; createdAt: Date }>(
    `INSERT INTO calm_tool_sessions
      (id, user_id, screening_id, tool_type, pre_distress_level, post_distress_level,
       structured_payload_encrypted, encryption_key_version, completed, duration_seconds)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id AS "sessionId", created_at AS "createdAt"`,
    [
      crypto.randomUUID(),
      ctx.userId,
      data.screeningId ?? null,
      data.toolType,
      data.preDistressLevel ?? null,
      data.postDistressLevel ?? null,
      encrypted,
      encrypted === null ? null : 1,
      data.completed,
      data.durationSeconds ?? null,
    ],
  );
  return result.rows[0]!;
}

async function createSession(ctx: Context) {
  const data = CreateCalmToolSessionRequestSchema.parse(ctx.body);
  await requireScreeningOwnership(ctx, data.screeningId);
  const freeText = [
    data.groundingMeta?.reflectionNote ?? '',
    data.unblockerMeta?.overwhelmingTask ?? '',
    ...(data.unblockerMeta?.microSteps.map((step) => step.label) ?? []),
  ].join(' ');
  const crisisDetected = crisisInText(freeText);
  const pre = data.preDistressLevel ?? null;
  const post = data.postDistressLevel ?? null;
  const response = {
    toolType: data.toolType,
    preDistressLevel: pre,
    postDistressLevel: post,
    distressDelta: distressDelta(pre, post),
    durationSeconds: data.durationSeconds ?? null,
  };
  if (crisisDetected) {
    await ctx.audit(
      'CALM_TOOL_CRISIS_INTERCEPTED',
      'CALM_TOOL_SESSION',
      data.screeningId ?? ctx.userId,
    );
    return json(
      {
        ...response,
        sessionId: null,
        crisisDetected: true,
        crisisProtocol: CRISIS_CONTAINMENT_PROTOCOL,
        completed: false,
        hasEncryptedPayload: false,
        createdAt: new Date().toISOString(),
      },
      201,
    );
  }
  const payload = {
    ...(data.breathingMeta ? { breathingMeta: data.breathingMeta } : {}),
    ...(data.groundingMeta ? { groundingMeta: data.groundingMeta } : {}),
    ...(data.unblockerMeta ? { unblockerMeta: data.unblockerMeta } : {}),
  };
  const encrypted =
    !data.ephemeralMode && Object.keys(payload).length > 0
      ? ctx.encrypt(JSON.stringify(payload), `calm-tool:payload:${ctx.userId}`)
      : null;
  const saved = await persistSession(ctx, data, encrypted);
  return json(
    {
      ...response,
      sessionId: saved.sessionId,
      crisisDetected: false,
      crisisProtocol: null,
      completed: data.completed,
      hasEncryptedPayload: encrypted !== null,
      createdAt: iso(saved.createdAt),
    },
    201,
  );
}

async function cognitiveReframer(ctx: Context) {
  const data = CognitiveReframerRequestSchema.parse(ctx.body);
  await requireScreeningOwnership(ctx, data.screeningId);
  const situation = sanitizeStudentFreeText(data.situation) ?? data.situation.trim();
  const automaticThought =
    sanitizeStudentFreeText(data.automaticThought) ?? data.automaticThought.trim();
  if (crisisInText(`${situation} ${automaticThought}`)) {
    await ctx.audit(
      'COGNITIVE_REFRAMER_CRISIS_INTERCEPTED',
      'CALM_TOOL_SESSION',
      data.screeningId ?? ctx.userId,
    );
    return json(
      {
        sessionId: null,
        crisisDetected: true,
        crisisProtocol: CRISIS_CONTAINMENT_PROTOCOL,
        reframe: null,
        fallbackUsed: false,
        modelUsed: null,
        createdAt: new Date().toISOString(),
      },
      201,
    );
  }
  const reframe = buildDeterministicCognitiveReframerFallback({
    identifiedBias: data.identifiedBias,
  });
  const encrypted = ctx.encrypt(
    JSON.stringify({ situation, automaticThought, identifiedBias: data.identifiedBias, reframe }),
    `calm-tool:cognitive-reframer:${ctx.userId}`,
  );
  const saved = await persistSession(
    ctx,
    {
      ...data,
      toolType: 'COGNITIVE_REFRAMER',
      completed: true,
      ephemeralMode: false,
    },
    encrypted,
  );
  return json(
    {
      sessionId: saved.sessionId,
      crisisDetected: false,
      crisisProtocol: null,
      reframe,
      fallbackUsed: true,
      modelUsed: null,
      createdAt: iso(saved.createdAt),
    },
    201,
  );
}

async function rateJournal(ctx: Context, id: string) {
  const sessionId = CognitiveReframerRequestSchema.shape.screeningId.unwrap().unwrap().parse(id);
  const body = ctx.body as Record<string, unknown> | null;
  const level = CognitiveReframerRequestSchema.shape.postDistressLevel
    .unwrap()
    .unwrap()
    .parse(body?.postDistressLevel);
  const result = await ctx.db.query(
    `UPDATE calm_tool_sessions SET post_distress_level = $1
     WHERE id = $2 AND user_id = $3 AND tool_type = 'COGNITIVE_REFRAMER'
       AND (post_distress_level IS NULL OR post_distress_level = $1) RETURNING id`,
    [level, sessionId, ctx.userId],
  );
  if (result.rowCount !== 1)
    fail(404, 'RATING_NOT_FOUND', 'No hay una valoración pendiente para esta sesión.');
  return json({ sessionId });
}

async function history(ctx: Context) {
  const { limit } = CalmToolHistoryQuerySchema.parse(Object.fromEntries(ctx.url.searchParams));
  type SessionRow = Omit<CalmToolHistoryItem, 'createdAt' | 'distressDelta'> & { createdAt: Date };
  const result = await ctx.db.query<SessionRow>(
    `SELECT ${sessionProjection} FROM calm_tool_sessions WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [ctx.userId, limit],
  );
  const sessions = result.rows.map((row) => ({
    ...row,
    createdAt: iso(row.createdAt),
    distressDelta: distressDelta(row.preDistressLevel, row.postDistressLevel),
  }));
  return json({ sessions, summary: computeCalmToolHistorySummary(sessions) });
}

async function upsertCheckin(ctx: Context) {
  const data = UpsertDailyCheckinRequestSchema.parse(ctx.body);
  const today = formatLimaCalendarDate(new Date());
  const shortNote = sanitizeStudentFreeText(data.shortNote)?.slice(0, 200) ?? null;
  const encrypted =
    shortNote === null ? null : ctx.encrypt(shortNote, `checkin:note:${ctx.userId}`);
  const crisisDetected = shortNote !== null && crisisInText(shortNote);
  const updateNote = data.shortNote !== undefined;
  type CheckinRow = CheckinTrendPoint & { checkinId: string; createdAt: Date };
  const result = await ctx.db.query<CheckinRow>(
    `INSERT INTO daily_checkins
      (id, user_id, checkin_date, mood_score, sleep_score, academic_load_score, short_note_encrypted, encryption_key_version)
     VALUES ($1, $2, $3::date, $4, $5, $6, $7, $8)
     ON CONFLICT (user_id, checkin_date) DO UPDATE SET
       mood_score = EXCLUDED.mood_score, sleep_score = EXCLUDED.sleep_score,
       academic_load_score = EXCLUDED.academic_load_score,
       short_note_encrypted = CASE WHEN $9 THEN EXCLUDED.short_note_encrypted ELSE daily_checkins.short_note_encrypted END,
       encryption_key_version = CASE WHEN $9 THEN EXCLUDED.encryption_key_version ELSE daily_checkins.encryption_key_version END
     RETURNING ${checkinProjection}`,
    [
      crypto.randomUUID(),
      ctx.userId,
      today,
      data.moodScore,
      data.sleepScore,
      data.academicLoadScore,
      encrypted,
      encrypted === null ? null : 1,
      updateNote,
    ],
  );
  const saved = result.rows[0]!;
  if (crisisDetected)
    await ctx.audit('DAILY_CHECKIN_CRISIS_DETECTED', 'DAILY_CHECKIN', saved.checkinId);
  return json({
    ...saved,
    createdAt: iso(saved.createdAt),
    crisisDetected,
    crisisProtocol: crisisDetected ? CRISIS_CONTAINMENT_PROTOCOL : null,
  });
}

export async function readCheckinTrends(ctx: Context, window: CheckinWindow) {
  const todayLima = formatLimaCalendarDate(new Date());
  const result = await ctx.db.query<CheckinTrendPoint>(
    `SELECT checkin_date::text AS "checkinDate", mood_score AS "moodScore", sleep_score AS "sleepScore",
      academic_load_score AS "academicLoadScore", (short_note_encrypted IS NOT NULL) AS "hasEncryptedNote"
     FROM daily_checkins WHERE user_id = $1 AND checkin_date >= $2::date ORDER BY checkin_date`,
    [ctx.userId, shiftCalendarDate(todayLima, -90)],
  );
  return computeCheckinTrends({ window, todayLima, entries: result.rows });
}

export async function wellness(ctx: Context): Promise<Response | undefined> {
  if (ctx.request.method === 'POST') {
    if (ctx.path === '/api/v1/calm-tools/sessions') return createSession(ctx);
    if (ctx.path === '/api/v1/calm-tools/cognitive-reframer') return cognitiveReframer(ctx);
    const rating = /^\/api\/v1\/calm-tools\/sessions\/([^/]+)\/rating$/.exec(ctx.path);
    if (rating) return rateJournal(ctx, rating[1]!);
    if (ctx.path === '/api/v1/checkins') return upsertCheckin(ctx);
  }
  if (ctx.request.method === 'GET') {
    if (ctx.path === '/api/v1/calm-tools/history') return history(ctx);
    if (ctx.path === '/api/v1/checkins/trends') {
      const { window } = CheckinTrendsQuerySchema.parse(Object.fromEntries(ctx.url.searchParams));
      return json(await readCheckinTrends(ctx, window));
    }
  }
  return undefined;
}
