import {
  CreateScreeningRequestSchema,
  CreateScreeningResponseSchema,
  CrisisAckResponseSchema,
  ListScreeningsQuerySchema,
  ListScreeningsResponseSchema,
  ScreeningDetailResponseSchema,
  ScreeningStudentAiReportDtoSchema,
  type ScreeningDimensionDto,
} from '@campusmente/contracts';
import { z } from 'zod';
import { assessScreening } from '../../api/src/modules/screening/domain/psychometric-engine';
import { CRISIS_CONTAINMENT_PROTOCOL } from '../../api/src/modules/screening/domain/crisis-firewall';
import {
  buildDeterministicScreeningFallback,
  sanitizeStudentFreeText,
} from '../../api/src/modules/screening/domain/screening-narrative.helper';
import { type Context, fail, json } from './runtime';

const basePath = '/api/v1/screenings';
const dimensionOrder = ['ANXIETY', 'MOOD', 'ACADEMIC_BURNOUT', 'SLEEP', 'ACUTE_RISK'];
const dimensionSql = `SELECT dimension, raw_score AS "rawScore", max_score AS "maxScore",
  normalized_pct::float8 AS "normalizedPct", severity, interpretation_key AS "interpretationKey"
  FROM screening_dimension_scores WHERE screening_id=$1`;

interface ScreeningRow {
  id: string;
  status: string;
  overall_risk_level: string;
  triggers_selected: string[];
  completed_at: Date;
  school_id_snapshot: string;
  academic_cycle_snapshot: number | null;
}

async function dimensions(ctx: Context, id: string) {
  const result = await ctx.db.query<ScreeningDimensionDto>(dimensionSql, [id]);
  return result.rows.sort(
    (a, b) => dimensionOrder.indexOf(a.dimension) - dimensionOrder.indexOf(b.dimension),
  );
}

async function detail(ctx: Context, id: string) {
  const result = await ctx.db.query<ScreeningRow>(
    'SELECT * FROM screenings WHERE id=$1 AND user_id=$2',
    [id, ctx.userId],
  );
  const row = result.rows[0];
  if (!row) fail(404, 'NOT_FOUND', 'Evaluación no encontrada para el estudiante autenticado.');
  const reportResult = await ctx.db.query(
    `SELECT student_empathic_summary, identified_stressors,
    recommended_tools, rag_chunk_ids, model_used, tier_used, fallback_used, created_at
    FROM ai_preclinical_reports WHERE screening_id=$1`,
    [id],
  );
  const report = reportResult.rows[0];
  const aiReport = report
    ? ScreeningStudentAiReportDtoSchema.parse({
        empathicReflection: report.student_empathic_summary,
        dimensionConnections: report.identified_stressors.dimensionConnections ?? [],
        recommendedTools: report.recommended_tools,
        suggestUnschVisit: report.identified_stressors.suggestUnschVisit === true,
        practicalNextStep: report.identified_stressors.practicalNextStep ?? '',
        ragChunkIds: report.rag_chunk_ids,
        modelUsed: report.model_used,
        tierUsed: report.tier_used,
        fallbackUsed: report.fallback_used,
        createdAt: report.created_at.toISOString(),
      })
    : null;
  const crisisResult = await ctx.db.query(
    `SELECT trigger_source, acknowledged_resources_at
    FROM crisis_events WHERE screening_id=$1 AND user_id=$2`,
    [id, ctx.userId],
  );
  const crisis = crisisResult.rows[0];
  return ScreeningDetailResponseSchema.parse({
    screeningId: row.id,
    status: row.status,
    overallRiskLevel: row.overall_risk_level,
    crisisDetected: row.status === 'CRISIS_LOCKED' || Boolean(crisis),
    schoolIdSnapshot: row.school_id_snapshot,
    academicCycleSnapshot: row.academic_cycle_snapshot,
    triggersSelected: row.triggers_selected,
    dimensions: await dimensions(ctx, id),
    aiReport,
    crisis: crisis
      ? {
          triggerSource: crisis.trigger_source,
          acknowledgedResourcesAt: crisis.acknowledged_resources_at?.toISOString() ?? null,
          protocol: CRISIS_CONTAINMENT_PROTOCOL,
        }
      : null,
    completedAt: row.completed_at.toISOString(),
  });
}

async function create(ctx: Context, enqueue: (id: string) => void): Promise<Response> {
  const input = CreateScreeningRequestSchema.parse(ctx.body);
  const freeText = sanitizeStudentFreeText(input.freeText);
  const assessment = assessScreening(input, { freeText });
  const studentResult = await ctx.db.query(
    `SELECT school_id, academic_cycle FROM users
    WHERE id=$1 AND role='STUDENT' AND status='ACTIVE'`,
    [ctx.userId],
  );
  const student = studentResult.rows[0];
  if (!student?.school_id)
    fail(
      400,
      'VALIDATION_ERROR',
      'El perfil del estudiante debe tener una escuela profesional UNSCH asignada para registrar un tamizaje.',
    );
  const id = crypto.randomUUID();
  const status = assessment.crisis.triggered ? 'CRISIS_LOCKED' : 'AI_FALLBACK';
  const saved = await ctx.db.query<{ completed_at: Date }>(
    `INSERT INTO screenings
    (id,user_id,school_id_snapshot,academic_cycle_snapshot,status,overall_risk_level,
     triggers_selected,free_text_encrypted,encryption_key_version)
    VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9) RETURNING completed_at`,
    [
      id,
      ctx.userId,
      student.school_id,
      student.academic_cycle,
      status,
      assessment.overallRiskLevel,
      JSON.stringify(input.triggersSelected),
      freeText ? ctx.encrypt(freeText, `screening:freetext:${ctx.userId}`) : null,
      freeText ? 1 : null,
    ],
  );
  const groups = [
    ['GAD7', 'GAD7_Q', input.gad7],
    ['PHQ9', 'PHQ9_Q', input.phq9],
    ['BURNOUT_UNSCH', 'BURNOUT_Q', input.burnoutUnsch],
    ['SLEEP_BRIEF', 'SLEEP_Q', input.sleepBrief],
    ['SAFETY_CHECK', 'SAFETY_Q', [input.safetyDirectConfirmation]],
  ] as const;
  const answers = groups.flatMap(([instrument, prefix, values]) =>
    values.map((rawValue, index) => ({
      id: crypto.randomUUID(),
      instrument,
      question: `${prefix}${index + 1}`,
      value: rawValue,
    })),
  );
  await ctx.db.query(
    `INSERT INTO screening_answers (id,screening_id,instrument_code,question_code,raw_value)
    SELECT id::uuid,$1,instrument,question,value FROM jsonb_to_recordset($2::jsonb)
    AS a(id text,instrument text,question text,value smallint)`,
    [id, JSON.stringify(answers)],
  );
  await ctx.db.query(
    `INSERT INTO screening_dimension_scores
    (id,screening_id,dimension,raw_score,max_score,normalized_pct,severity,interpretation_key)
    SELECT id::uuid,$1,dimension::"ScreeningDimension",raw,max,pct,severity::"DimensionSeverity",interpretation
    FROM jsonb_to_recordset($2::jsonb) AS d(id text,dimension text,raw smallint,max smallint,
      pct numeric,severity text,interpretation text)`,
    [
      id,
      JSON.stringify(
        assessment.dimensions.map((d) => ({
          id: crypto.randomUUID(),
          dimension: d.dimension,
          raw: d.rawScore,
          max: d.maxScore,
          pct: d.normalizedPct,
          severity: d.severity,
          interpretation: d.interpretationKey,
        })),
      ),
    ],
  );
  if (assessment.crisis.triggered) {
    await ctx.db.query(
      `INSERT INTO crisis_events (id,screening_id,user_id,trigger_source)
      VALUES ($1,$2,$3,$4)`,
      [crypto.randomUUID(), id, ctx.userId, assessment.crisis.triggerSource],
    );
    await ctx.audit('CRISIS_LOCKED_TRIGGERED', 'SCREENING', id);
  } else {
    const fallback = buildDeterministicScreeningFallback({
      assessment,
      triggersSelected: input.triggersSelected,
      ragChunks: [],
    });
    const view = fallback.studentView;
    await ctx.db.query(
      `INSERT INTO ai_preclinical_reports
      (id,screening_id,student_empathic_summary,identified_stressors,recommended_tools,rag_chunk_ids,
       psychologist_brief_encrypted,encryption_key_version,model_used,tier_used,latency_ms,total_tokens,fallback_used)
      VALUES ($1,$2,$3,$4::jsonb,$5::jsonb,'[]'::jsonb,$6,1,'deterministic-local','LOCAL_FALLBACK',0,0,true)`,
      [
        crypto.randomUUID(),
        id,
        view.empathicReflection,
        JSON.stringify({
          primaryAcademicStressors: fallback.psychologistBrief.primaryAcademicStressors,
          dimensionConnections: view.dimensionConnections,
          suggestUnschVisit: view.suggestUnschVisit,
          practicalNextStep: view.practicalNextStep,
        }),
        JSON.stringify(view.recommendedTools),
        ctx.encrypt(
          JSON.stringify(fallback.psychologistBrief),
          `screening:psychologist-brief:${id}`,
        ),
      ],
    );
    await ctx.audit('SCREENING_COMPLETED', 'SCREENING', id);
    enqueue(id);
  }
  return json(
    CreateScreeningResponseSchema.parse({
      screeningId: id,
      status,
      overallRiskLevel: assessment.overallRiskLevel,
      crisisDetected: assessment.crisis.triggered,
      dimensions: assessment.dimensions,
      aiAnalysis: { status: 'NOT_APPLICABLE', streamUrl: null },
      crisisProtocol: assessment.crisis.triggered ? CRISIS_CONTAINMENT_PROTOCOL : null,
      completedAt: saved.rows[0]!.completed_at.toISOString(),
    }),
    201,
  );
}

export async function screening(
  ctx: Context,
  enqueue: (id: string) => void,
): Promise<Response | undefined> {
  if (ctx.path !== basePath && !ctx.path.startsWith(`${basePath}/`)) return undefined;
  if (ctx.role !== 'STUDENT')
    fail(403, 'FORBIDDEN', 'Esta operación requiere una cuenta de estudiante.');
  const method = ctx.request.method;
  if (ctx.path === basePath && method === 'POST') return create(ctx, enqueue);
  if (ctx.path === basePath && method === 'GET') {
    const { page, limit } = ListScreeningsQuerySchema.parse(
      Object.fromEntries(ctx.url.searchParams),
    );
    const count = await ctx.db.query<{ total: number }>(
      'SELECT count(*)::int AS total FROM screenings WHERE user_id=$1',
      [ctx.userId],
    );
    const rows = await ctx.db.query<
      ScreeningRow & { has_report: boolean; crisis_detected: boolean }
    >(
      `SELECT s.*,
      EXISTS(SELECT 1 FROM ai_preclinical_reports r WHERE r.screening_id=s.id) AS has_report,
      EXISTS(SELECT 1 FROM crisis_events c WHERE c.screening_id=s.id) AS crisis_detected
      FROM screenings s WHERE user_id=$1 ORDER BY completed_at DESC,id DESC LIMIT $2 OFFSET $3`,
      [ctx.userId, limit, (page - 1) * limit],
    );
    const scores = await ctx.db.query<ScreeningDimensionDto & { screeningId: string }>(
      dimensionSql
        .replace('SELECT dimension,', 'SELECT screening_id AS "screeningId", dimension,')
        .replace('screening_id=$1', 'screening_id=ANY($1::uuid[])'),
      [rows.rows.map((row) => row.id)],
    );
    const items = rows.rows.map((row) => ({
      screeningId: row.id,
      status: row.status,
      overallRiskLevel: row.overall_risk_level,
      crisisDetected: row.status === 'CRISIS_LOCKED' || row.crisis_detected,
      triggersSelected: row.triggers_selected,
      dimensions: scores.rows
        .filter((score) => score.screeningId === row.id)
        .sort((a, b) => dimensionOrder.indexOf(a.dimension) - dimensionOrder.indexOf(b.dimension)),
      hasAiReport: row.has_report,
      completedAt: row.completed_at.toISOString(),
    }));
    const total = count.rows[0]!.total;
    await ctx.audit('CLINICAL_RESOURCE_READ', 'SCREENING', ctx.userId);
    return json(
      ListScreeningsResponseSchema.parse({
        items,
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      }),
    );
  }
  const match = /^\/api\/v1\/screenings\/([^/]+)(?:\/(crisis-ack|stream))?$/.exec(ctx.path);
  if (!match) return undefined;
  const id = z.string().uuid().parse(match[1]);
  if (!match[2] && method === 'GET') {
    const result = await detail(ctx, id);
    await ctx.audit('CLINICAL_RESOURCE_READ', 'SCREENING', id);
    return json(result);
  }
  if (match[2] === 'crisis-ack' && method === 'POST') {
    const ack = await ctx.db.query<{ acknowledged_resources_at: Date }>(
      `UPDATE crisis_events c
      SET acknowledged_resources_at=COALESCE(c.acknowledged_resources_at,NOW())
      FROM screenings s WHERE c.screening_id=s.id AND s.id=$1 AND s.user_id=$2 AND c.user_id=$2
      RETURNING c.acknowledged_resources_at`,
      [id, ctx.userId],
    );
    if (!ack.rows[0])
      fail(404, 'NOT_FOUND', 'No existe un evento de crisis asociado a esta evaluación.');
    await ctx.audit('CRISIS_RESOURCES_ACKNOWLEDGED', 'SCREENING', id);
    return json(
      CrisisAckResponseSchema.parse({
        screeningId: id,
        acknowledgedResourcesAt: ack.rows[0].acknowledged_resources_at.toISOString(),
      }),
    );
  }
  if (match[2] === 'stream' && method === 'GET') {
    const result = await detail(ctx, id);
    if (result.status === 'SCORED')
      fail(
        503,
        'SERVICE_UNAVAILABLE',
        'El análisis de esta evaluación todavía no está disponible.',
      );
    const event =
      result.status === 'CRISIS_LOCKED'
        ? 'crisis.locked'
        : result.status === 'AI_COMPLETED'
          ? 'ai.completed'
          : 'ai.fallback';
    await ctx.audit('CLINICAL_RESOURCE_READ', 'SCREENING', id);
    return new Response(
      `event: ${event}\ndata: ${JSON.stringify({
        event,
        screeningId: id,
        status: result.status,
        emittedAt: result.aiReport?.createdAt ?? result.completedAt,
        aiReport: result.aiReport,
      })}\n\n`,
      {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Accel-Buffering': 'no',
        },
      },
    );
  }
  return undefined;
}
