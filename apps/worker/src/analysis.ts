import { Client } from 'pg';
import { ACTIVE_CONSENT_VERSION, RecommendedToolCodeSchema } from '@campusmente/contracts';
import { z } from 'zod';
import { measureAnalysis, type Outcome } from './metrics';

export type AnalysisEnv = {
  APP_DB?: { connectionString: string };
  ANALYSIS_QUEUE?: { send(id: string): Promise<void> };
  AI?: {
    run(
      model: string,
      input: unknown,
    ): Promise<{ response?: string; usage?: { total_tokens?: number } }>;
  };
};
const model = '@cf/meta/llama-3.1-8b-instruct-fp8-fast';
const steps = {
  BREATHING: 'Haz una pausa breve con la respiración guiada antes de volver a tu actividad.',
  GROUNDING_54321:
    'Prueba el ejercicio 5-4-3-2-1. Empieza por nombrar cinco cosas que ves a tu alrededor.',
  COGNITIVE_REFRAMER:
    'Abre Ordena tus ideas y escribe una preocupación que quieras mirar desde otra perspectiva.',
  ACADEMIC_UNBLOCKER:
    'Elige una tarea pendiente y usa Desbloqueo académico para dividirla en tres pasos.',
};

// Recheck the original consent before inference and again before saving.
const eligible = `FROM screenings s JOIN users u ON u.id=s.user_id
  JOIN ai_preclinical_reports r ON r.screening_id=s.id
  WHERE s.id=$1 AND s.status='AI_FALLBACK' AND r.fallback_used AND u.status='ACTIVE'
  AND u.role='STUDENT' AND s.overall_risk_level<>'CRISIS'
  AND NOT EXISTS(SELECT 1 FROM crisis_events WHERE screening_id=s.id)
  AND EXISTS(SELECT 1 FROM consents c WHERE c.user_id=s.user_id AND c.version=$2
    AND c.accepted_screening AND c.accepted_ai_processing AND c.revoked_at IS NULL
    AND c.accepted_at<=s.completed_at)`;

// A reserved non-hex bucket shares the circuit across Worker instances.
const circuit = 'workers-ai:analysis';
async function protectedInference(
  db: Client,
  invoke: () => ReturnType<NonNullable<AnalysisEnv['AI']>['run']>,
) {
  // After cooldown only one consumer can reserve a recovery attempt.
  const permit = await db.query(
    `INSERT INTO worker_request_limits AS r(bucket,hits,expires_at)
    VALUES($1,0,now()) ON CONFLICT(bucket) DO UPDATE SET
    expires_at=CASE WHEN r.hits>=3 THEN now()+interval '60 seconds' ELSE r.expires_at END
    WHERE r.hits<3 OR r.expires_at<=now() RETURNING hits`,
    [circuit],
  );
  if (!permit.rowCount) throw Error('AI_CIRCUIT_OPEN');

  let timer: ReturnType<typeof setTimeout> | undefined;
  let result;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Error('AI_TIMEOUT')), 12000);
    });
    const output = await Promise.race([invoke(), timeout]);
    result = { code: RecommendedToolCodeSchema.parse(output.response?.trim()), output };
  } catch {
    await db.query(
      `UPDATE worker_request_limits SET hits=least(hits+1,3),
      expires_at=now()+interval '60 seconds' WHERE bucket=$1`,
      [circuit],
    );
    throw Error('AI_UNAVAILABLE');
  } finally {
    clearTimeout(timer);
  }
  if (permit.rows[0].hits > 0) {
    await db.query('UPDATE worker_request_limits SET hits=0,expires_at=now() WHERE bucket=$1', [
      circuit,
    ]);
  }
  return result;
}

export async function analyze(
  batch: { messages: readonly { body: unknown; attempts?: number }[] },
  env: AnalysisEnv,
) {
  for (const message of batch.messages) {
    const started = Date.now();
    let outcome: Outcome = 'failed';
    let db: Client | undefined;
    try {
      if (!env.APP_DB || !env.AI) throw Error('Analysis bindings unavailable');
      const id = z.string().uuid().parse(message.body);
      db = new Client({
        connectionString: env.APP_DB.connectionString,
        connectionTimeoutMillis: 5000,
        query_timeout: 8000,
      });
      await db.connect();
      const result = await db.query(
        `SELECT dimension,severity FROM screening_dimension_scores
        WHERE screening_id IN (SELECT s.id ${eligible}) AND dimension<>'ACUTE_RISK' ORDER BY dimension`,
        [id, ACTIVE_CONSENT_VERSION],
      );
      if (result.rows.length !== 4) {
        outcome = 'skipped';
        continue;
      }
      const start = Date.now();
      const ai = env.AI;
      const { code, output } = await protectedInference(db, () =>
        ai.run(model, {
          messages: [
            {
              role: 'system',
              content:
                'Choose one wellness activity for a student based on the relative levels. Return exactly one code: BREATHING, GROUNDING_54321, COGNITIVE_REFRAMER, ACADEMIC_UNBLOCKER. No explanation.',
            },
            {
              role: 'user',
              content: result.rows.map((d) => d.dimension + '=' + d.severity).join(', '),
            },
          ],
          max_tokens: 24,
          temperature: 0,
        }),
      );
      // A single statement prevents duplicate delivery from replacing a completed result.
      const saved = await db.query(
        `WITH completed AS (
        UPDATE screenings SET status='AI_COMPLETED' WHERE id IN (SELECT s.id ${eligible})
          AND status='AI_FALLBACK' RETURNING id
      ) UPDATE ai_preclinical_reports SET
        identified_stressors=jsonb_set(identified_stressors,'{practicalNextStep}',to_jsonb($3::text)),
        recommended_tools=jsonb_build_array($4::text),model_used=$5,tier_used='WORKERS_AI',
        latency_ms=$6,total_tokens=$7,fallback_used=false
        WHERE screening_id IN (SELECT id FROM completed)`,
        [
          id,
          ACTIVE_CONSENT_VERSION,
          steps[code],
          code,
          model,
          Date.now() - start,
          output.usage?.total_tokens ?? 0,
        ],
      );
      outcome = saved.rowCount ? 'completed' : 'skipped';
    } catch (error) {
      if (error instanceof Error && error.message === 'AI_CIRCUIT_OPEN') outcome = 'circuit_open';
      if (error instanceof Error && error.message === 'AI_UNAVAILABLE') outcome = 'ai_unavailable';
      if (outcome === 'failed') throw Error('ANALYSIS_FAILED');
      throw error;
    } finally {
      await db?.end().catch(() => undefined);
      measureAnalysis(started, message.attempts ?? 1, outcome);
    }
  }
}
