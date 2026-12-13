import {
  ACTIVE_CONSENT_VERSION,
  ActiveContextPassResponseSchema,
  AttendContextPassResponseSchema,
  ContextPassClinicalSnapshotSchema,
  IssueContextPassRequestSchema,
  IssueContextPassResponseSchema,
  ResolveContextPassRequestSchema,
  ResolveContextPassResponseSchema,
  RevokeContextPassResponseSchema,
  ScreeningAiOutputSchema,
  type CheckinTrendPoint,
} from '@campusmente/contracts';
import {
  computeCheckinTrends,
  formatLimaCalendarDate,
  shiftCalendarDate,
} from '../../api/src/modules/checkins/domain/checkin-trends.engine';
import {
  computeContextPassExpiry,
  generateOpaqueQrToken,
  generateUnambiguousShortCode,
  normalizeShortCode,
} from '../../api/src/modules/context-passes/domain/context-pass-token.helper';
import { type Context, fail, json } from './runtime';

type PassRow = {
  id: string;
  user_id: string;
  screening_id: string;
  short_code_hint: string;
  encrypted_clinical_snapshot: string;
  status: string;
  expires_at: Date | string;
  created_at: Date | string;
  attended_at: Date | string | null;
  revoked_at: Date | string | null;
};

const iso = (value: Date | string) => new Date(value).toISOString();
const uuid = (value: string) => IssueContextPassRequestSchema.shape.screeningId.parse(value);

async function lockStudent(ctx: Context, userId: string, requireConsent: boolean) {
  // Use the same lock order for every pass mutation: student, consent, then pass.
  const student = await ctx.db.query(
    `SELECT id FROM users WHERE id = $1 AND role = 'STUDENT' AND status = 'ACTIVE' FOR UPDATE`,
    [userId],
  );
  if (!student.rowCount) return false;
  if (!requireConsent) return true;
  const consent = await ctx.db.query(
    `SELECT id FROM consents WHERE user_id = $1 AND version = $2
    AND accepted_screening AND accepted_ai_processing AND revoked_at IS NULL
    ORDER BY accepted_at DESC LIMIT 1 FOR SHARE`,
    [userId, ACTIVE_CONSENT_VERSION],
  );
  return Boolean(consent.rowCount);
}

async function denied(
  ctx: Context,
  action: string,
  id: string | null,
  expired = false,
): Promise<never> {
  await ctx.audit(action, 'CONTEXT_PASS', id, 'DENIED');
  if (expired)
    fail(410, 'PASS_EXPIRED', 'El pase de contexto ha expirado (vigencia máxima de 7 días).');
  fail(
    404,
    'PASS_NOT_FOUND_OR_INACTIVE',
    'El pase de contexto no existe o ya no se encuentra activo.',
  );
}

async function snapshot(ctx: Context, screeningId: string) {
  const result = await ctx.db.query(
    `SELECT s.id AS "screeningId", s.status AS "screeningStatus",
      s.overall_risk_level AS "overallRiskLevel", s.academic_cycle_snapshot AS "academicCycle",
      s.completed_at AS "completedAt", s.triggers_selected AS "triggersSelected",
      COALESCE(NULLIF(TRIM(u.display_alias), ''), 'Estudiante UNSCH') AS "studentAlias",
      sc.name AS "schoolName", f.name AS "facultyName",
      (s.status = 'CRISIS_LOCKED' OR EXISTS (SELECT 1 FROM crisis_events ce WHERE ce.screening_id = s.id)) AS "crisisDetected",
      r.psychologist_brief_encrypted AS "briefEncrypted"
    FROM screenings s JOIN users u ON u.id = s.user_id
    JOIN schools sc ON sc.id = s.school_id_snapshot JOIN faculties f ON f.id = sc.faculty_id
    LEFT JOIN ai_preclinical_reports r ON r.screening_id = s.id
    WHERE s.id = $1 AND s.user_id = $2`,
    [screeningId, ctx.userId],
  );
  const source = result.rows[0];
  if (!source) {
    await ctx.audit('CONTEXT_PASS_ISSUE_DENIED', 'CONTEXT_PASS', screeningId, 'DENIED');
    fail(404, 'SCREENING_NOT_FOUND', 'Evaluación no encontrada para el estudiante autenticado.');
  }
  const dimensions = await ctx.db.query(
    `SELECT dimension, raw_score AS "rawScore", max_score AS "maxScore",
      normalized_pct::float8 AS "normalizedPct", severity, interpretation_key AS "interpretationKey"
    FROM screening_dimension_scores WHERE screening_id = $1
    ORDER BY CASE dimension WHEN 'ANXIETY' THEN 0 WHEN 'MOOD' THEN 1 WHEN 'ACADEMIC_BURNOUT' THEN 2
      WHEN 'SLEEP' THEN 3 ELSE 4 END`,
    [screeningId],
  );
  const today = formatLimaCalendarDate(new Date());
  const entries = await ctx.db.query<CheckinTrendPoint>(
    `SELECT to_char(checkin_date, 'YYYY-MM-DD') AS "checkinDate",
      mood_score AS "moodScore", sleep_score AS "sleepScore", academic_load_score AS "academicLoadScore",
      (short_note_encrypted IS NOT NULL) AS "hasEncryptedNote"
    FROM daily_checkins WHERE user_id = $1 AND checkin_date >= $2::date AND checkin_date <= $3::date
    ORDER BY checkin_date`,
    [ctx.userId, shiftCalendarDate(today, -90), today],
  );
  const trends = computeCheckinTrends({ window: '7d', todayLima: today, entries: entries.rows });
  return ContextPassClinicalSnapshotSchema.parse({
    ...source,
    completedAt: iso(source.completedAt),
    dimensions: dimensions.rows,
    psychologistBrief: source.briefEncrypted
      ? ScreeningAiOutputSchema.shape.psychologistBrief.parse(
          JSON.parse(
            ctx.decrypt(source.briefEncrypted, `screening:psychologist-brief:${screeningId}`),
          ),
        )
      : null,
    recentCheckins: {
      window: '7d',
      entriesCount: trends.series.length,
      currentStreakDays: trends.currentStreakDays,
      averages: trends.averages,
      deteriorationAlert: trends.deteriorationAlert,
    },
  });
}

async function issue(ctx: Context) {
  const dto = IssueContextPassRequestSchema.parse(ctx.body);
  await ctx.limit('context_pass_issue', 10, 60);
  if (!(await lockStudent(ctx, ctx.userId, true))) {
    await ctx.audit('CONTEXT_PASS_ISSUE_DENIED', 'CONTEXT_PASS', dto.screeningId, 'DENIED');
    fail(403, 'CONSENT_REQUIRED', 'Se requiere un consentimiento vigente para emitir el pase.');
  }
  const clinicalSnapshot = await snapshot(ctx, dto.screeningId);
  const id = crypto.randomUUID();
  const qrToken = generateOpaqueQrToken();
  // The schema guarantees unique hashes; choose a free short code before revoking the current pass.
  let shortCode = '';
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = generateUnambiguousShortCode();
    const existing = await ctx.db.query(
      'SELECT id FROM context_passes WHERE short_code_hash = $1',
      [ctx.hmac(candidate, 'short_code')],
    );
    if (!existing.rowCount) {
      shortCode = candidate;
      break;
    }
  }
  if (!shortCode)
    fail(503, 'PASS_ISSUE_UNAVAILABLE', 'No se pudo generar el pase. Inténtalo nuevamente.');
  const now = new Date();
  const expiresAt = computeContextPassExpiry(now);
  await ctx.db.query(
    `UPDATE context_passes SET status = 'REVOKED', revoked_at = $2
    WHERE user_id = $1 AND status = 'ACTIVE'`,
    [ctx.userId, now],
  );
  const created = await ctx.db.query(
    `INSERT INTO context_passes
      (id, user_id, screening_id, qr_token_hash, short_code_hash, short_code_hint,
       encrypted_clinical_snapshot, encryption_key_version, status, expires_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, 1, 'ACTIVE', $8) RETURNING created_at`,
    [
      id,
      ctx.userId,
      dto.screeningId,
      ctx.hash(qrToken),
      ctx.hmac(shortCode, 'short_code'),
      shortCode.slice(0, 2),
      ctx.encrypt(JSON.stringify(clinicalSnapshot), `context-pass:snapshot:${id}`),
      expiresAt,
    ],
  );
  await ctx.audit('CONTEXT_PASS_ISSUED', 'CONTEXT_PASS', id);
  return json(
    IssueContextPassResponseSchema.parse({
      passId: id,
      screeningId: dto.screeningId,
      status: 'ACTIVE',
      qrToken,
      shortCode,
      shortCodeHint: shortCode.slice(0, 2),
      expiresAt: expiresAt.toISOString(),
      createdAt: iso(created.rows[0].created_at),
    }),
    201,
  );
}

async function active(ctx: Context) {
  await lockStudent(ctx, ctx.userId, false);
  const { rows } = await ctx.db.query<PassRow>(
    `SELECT * FROM context_passes WHERE user_id = $1
    AND status IN ('ACTIVE', 'ATTENDED') ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
    [ctx.userId],
  );
  const pass = rows[0];
  if (!pass) return json({ pass: null });
  if (pass.status === 'ACTIVE' && new Date(pass.expires_at).getTime() <= Date.now()) {
    await ctx.db.query(
      `UPDATE context_passes SET status = 'EXPIRED' WHERE id = $1 AND status = 'ACTIVE'`,
      [pass.id],
    );
    return json({ pass: null });
  }
  return json(
    ActiveContextPassResponseSchema.parse({
      pass: {
        passId: pass.id,
        screeningId: pass.screening_id,
        status: pass.status,
        shortCodeHint: pass.short_code_hint.trim(),
        expiresAt: iso(pass.expires_at),
        attendedAt: pass.attended_at ? iso(pass.attended_at) : null,
        createdAt: iso(pass.created_at),
      },
    }),
  );
}

async function revoke(ctx: Context, id: string) {
  await lockStudent(ctx, ctx.userId, false);
  const { rows } = await ctx.db.query<PassRow>(
    `SELECT * FROM context_passes
    WHERE id = $1 AND user_id = $2 FOR UPDATE`,
    [id, ctx.userId],
  );
  const pass = rows[0];
  if (!pass || !['ACTIVE', 'REVOKED'].includes(pass.status)) {
    return denied(ctx, 'CONTEXT_PASS_REVOKE_DENIED', id);
  }
  const revokedAt = pass.revoked_at ? iso(pass.revoked_at) : new Date().toISOString();
  if (pass.status !== 'REVOKED')
    await ctx.db.query(
      `UPDATE context_passes
    SET status = 'REVOKED', revoked_at = $2 WHERE id = $1 AND user_id = $3 AND status = 'ACTIVE'`,
      [id, revokedAt, ctx.userId],
    );
  await ctx.audit('CONTEXT_PASS_REVOKED', 'CONTEXT_PASS', id);
  return json(RevokeContextPassResponseSchema.parse({ passId: id, status: 'REVOKED', revokedAt }));
}

async function professionalPass(ctx: Context, id: string, action: 'RESOLVE' | 'ATTEND') {
  const result = await ctx.db.query<{ user_id: string }>(
    'SELECT user_id FROM context_passes WHERE id = $1',
    [id],
  );
  const studentId = result.rows[0]?.user_id;
  if (!studentId || !(await lockStudent(ctx, studentId, true)))
    return denied(ctx, `CONTEXT_PASS_${action}_DENIED`, id);
  const { rows } = await ctx.db.query<PassRow>(
    'SELECT * FROM context_passes WHERE id = $1 FOR UPDATE',
    [id],
  );
  const pass = rows[0];
  if (!pass || pass.status === 'REVOKED' || pass.status === 'ATTENDED')
    return denied(ctx, `CONTEXT_PASS_${action}_DENIED`, id);
  if (pass.status === 'EXPIRED' || new Date(pass.expires_at).getTime() <= Date.now()) {
    return denied(ctx, `CONTEXT_PASS_${action}_EXPIRED`, id, true);
  }
  if (pass.status !== 'ACTIVE') return denied(ctx, `CONTEXT_PASS_${action}_DENIED`, id);
  return pass;
}

async function resolve(ctx: Context) {
  const dto = ResolveContextPassRequestSchema.parse(ctx.body);
  const byQr = Boolean(dto.qrToken);
  const hash = byQr
    ? ctx.hash(dto.qrToken!)
    : ctx.hmac(normalizeShortCode(dto.shortCode ?? ''), 'short_code');
  const found = await ctx.db.query<{ id: string }>(
    `SELECT id FROM context_passes WHERE ${byQr ? 'qr_token_hash' : 'short_code_hash'} = $1`,
    [hash],
  );
  if (!found.rows[0]) return denied(ctx, 'CONTEXT_PASS_RESOLVE_DENIED', null);
  const pass = await professionalPass(ctx, found.rows[0].id, 'RESOLVE');
  const clinicalSnapshot = ContextPassClinicalSnapshotSchema.parse(
    JSON.parse(ctx.decrypt(pass.encrypted_clinical_snapshot, `context-pass:snapshot:${pass.id}`)),
  );
  await ctx.audit('CONTEXT_PASS_RESOLVED', 'CONTEXT_PASS', pass.id);
  return json(
    ResolveContextPassResponseSchema.parse({
      passId: pass.id,
      status: pass.status,
      shortCodeHint: pass.short_code_hint.trim(),
      expiresAt: iso(pass.expires_at),
      attendedAt: pass.attended_at ? iso(pass.attended_at) : null,
      snapshot: clinicalSnapshot,
    }),
  );
}

async function attend(ctx: Context, id: string) {
  await professionalPass(ctx, id, 'ATTEND');
  const updated = await ctx.db.query<{ attended_at: Date }>(
    `UPDATE context_passes SET status = 'ATTENDED',
      attended_at = clock_timestamp(), attended_by_psychologist_id = $2
    WHERE id = $1 AND status = 'ACTIVE' AND expires_at > clock_timestamp() RETURNING attended_at`,
    [id, ctx.userId],
  );
  if (!updated.rows[0]) return denied(ctx, 'CONTEXT_PASS_ATTEND_EXPIRED', id, true);
  await ctx.audit('CONTEXT_PASS_ATTENDED', 'CONTEXT_PASS', id);
  return json(
    AttendContextPassResponseSchema.parse({
      passId: id,
      status: 'ATTENDED',
      attendedAt: iso(updated.rows[0].attended_at),
      attendedByPsychologistId: ctx.userId,
    }),
  );
}

export async function passes(ctx: Context): Promise<Response | undefined> {
  const method = ctx.request.method;
  if (ctx.path === '/api/v1/context-passes' && method === 'POST') return issue(ctx);
  if (ctx.path === '/api/v1/context-passes/active' && method === 'GET') return active(ctx);
  const revocation = ctx.path.match(/^\/api\/v1\/context-passes\/([^/]+)\/revoke$/);
  if (revocation && method === 'POST') return revoke(ctx, uuid(revocation[1]));
  if (ctx.path === '/api/v1/psychologist/passes/resolve' && method === 'POST') return resolve(ctx);
  const attendance = ctx.path.match(/^\/api\/v1\/psychologist\/passes\/([^/]+)\/attend$/);
  if (attendance && method === 'POST') return attend(ctx, uuid(attendance[1]));
  return undefined;
}
