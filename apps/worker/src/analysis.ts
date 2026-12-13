import { Client } from 'pg';
import { ACTIVE_CONSENT_VERSION, RecommendedToolCodeSchema } from '@campusmente/contracts';
import { z } from 'zod';

export type AnalysisEnv = {
  APP_DB?: {connectionString:string};
  ANALYSIS_QUEUE?: {send(id:string):Promise<void>};
  AI?: {run(model:string,input:unknown):Promise<{response?:string;usage?:{total_tokens?:number}}>};
};
const model='@cf/meta/llama-3.1-8b-instruct-fp8-fast';
const steps={
  BREATHING:'Haz una pausa breve con la respiración guiada antes de volver a tu actividad.',
  GROUNDING_54321:'Prueba el ejercicio 5-4-3-2-1. Empieza por nombrar cinco cosas que ves a tu alrededor.',
  COGNITIVE_REFRAMER:'Abre Ordena tus ideas y escribe una preocupación que quieras mirar desde otra perspectiva.',
  ACADEMIC_UNBLOCKER:'Elige una tarea pendiente y usa Desbloqueo académico para dividirla en tres pasos.',
};

// Recheck the original consent before inference and again before saving.
const eligible=`FROM screenings s JOIN users u ON u.id=s.user_id
  JOIN ai_preclinical_reports r ON r.screening_id=s.id
  WHERE s.id=$1 AND s.status='AI_FALLBACK' AND r.fallback_used AND u.status='ACTIVE'
  AND u.role='STUDENT' AND s.overall_risk_level<>'CRISIS'
  AND NOT EXISTS(SELECT 1 FROM crisis_events WHERE screening_id=s.id)
  AND EXISTS(SELECT 1 FROM consents c WHERE c.user_id=s.user_id AND c.version=$2
    AND c.accepted_screening AND c.accepted_ai_processing AND c.revoked_at IS NULL
    AND c.accepted_at<=s.completed_at)`;

export async function analyze(batch:{messages:readonly {body:unknown}[]},env:AnalysisEnv) {
  if(!env.APP_DB || !env.AI) throw Error('Analysis bindings unavailable');
  for(const message of batch.messages) {
    const id=z.string().uuid().parse(message.body);
    const db=new Client({connectionString:env.APP_DB.connectionString,connectionTimeoutMillis:5000,query_timeout:8000});
    try {
      await db.connect();
      const result=await db.query(`SELECT dimension,severity FROM screening_dimension_scores
        WHERE screening_id IN (SELECT s.id ${eligible}) AND dimension<>'ACUTE_RISK' ORDER BY dimension`,
        [id,ACTIVE_CONSENT_VERSION]);
      if(result.rows.length!==4) continue;
      const start=Date.now();
      const output=await env.AI.run(model,{
        messages:[{role:'system',content:'Choose one wellness activity for a student based on the relative levels. Return exactly one code: BREATHING, GROUNDING_54321, COGNITIVE_REFRAMER, ACADEMIC_UNBLOCKER. No explanation.'},
          {role:'user',content:result.rows.map(d=>d.dimension+'='+d.severity).join(', ')}],
        max_tokens:24,temperature:0,
      });
      const code=RecommendedToolCodeSchema.parse(output.response?.trim());
      // A single statement prevents duplicate delivery from replacing a completed result.
      await db.query(`WITH completed AS (
        UPDATE screenings SET status='AI_COMPLETED' WHERE id IN (SELECT s.id ${eligible})
          AND status='AI_FALLBACK' RETURNING id
      ) UPDATE ai_preclinical_reports SET
        identified_stressors=jsonb_set(identified_stressors,'{practicalNextStep}',to_jsonb($3::text)),
        recommended_tools=jsonb_build_array($4::text),model_used=$5,tier_used='WORKERS_AI',
        latency_ms=$6,total_tokens=$7,fallback_used=false
        WHERE screening_id IN (SELECT id FROM completed)`,
        [id,ACTIVE_CONSENT_VERSION,steps[code],code,model,Date.now()-start,output.usage?.total_tokens??0]);
    } finally {
      await db.end().catch(()=>undefined);
    }
  }
}
