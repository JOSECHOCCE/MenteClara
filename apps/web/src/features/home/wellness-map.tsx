import Image from 'next/image';
import { useEffect, useState } from 'react';
import {
  ScreeningDetailResponseSchema,
  type CreateScreeningResponse,
  type ScreeningDetailResponse,
  type RecommendedToolCode,
} from '@campusmente/contracts';
import type { createHttpClient } from '../../lib/api/http-client';
import { sections, totalQuestions } from './assessment-data';

type Result = CreateScreeningResponse | ScreeningDetailResponse;
type Props = {
  initial: Result | string;
  http: ReturnType<typeof createHttpClient>;
  onHistory: () => void;
  onGuide: () => void;
  onTool: (tool: RecommendedToolCode) => void;
};

const areas = ['MOOD', 'ANXIETY', 'SLEEP', 'ACADEMIC_BURNOUT', 'ACUTE_RISK'] as const;
const tones = ['#cc743c', '#8669c3', '#4878b4', '#bb8528', '#428470'];
const levels = {
  MINIMAL: 'Mínimo',
  MILD: 'Leve',
  MODERATE: 'Moderado',
  MODERATELY_SEVERE: 'Moderadamente severo',
  SEVERE: 'Severo',
  CRITICAL: 'Crítico',
};
export const resources = {
  BREATHING: [
    'Respira un momento',
    'Sigue una respiración guiada.',
    '◌',
    'Apoya los pies en el suelo. Toma aire suavemente y suéltalo a tu ritmo. Repite tres veces, sin forzar la respiración.',
  ],
  GROUNDING_54321: [
    'Vuelve al presente',
    'Observa lo que te rodea.',
    '✦',
    'Nombra cinco cosas que ves, cuatro que puedes tocar, tres que escuchas, dos que hueles y una que saboreas.',
  ],
  COGNITIVE_REFRAMER: [
    'Ordena tus ideas',
    'Mira tus pensamientos con calma.',
    '✧',
    'Identifica una idea que te preocupa. ¿Qué le dirías a un amigo que estuviera pensando lo mismo?',
  ],
  ACADEMIC_UNBLOCKER: [
    'Desbloqueo académico',
    'Elige un primer paso pequeño.',
    '◇',
    'Elige una tarea pendiente. Define una acción de cinco minutos, como abrir el material y anotar la primera duda.',
  ],
} as const;

function needsHelp(result: Result) {
  return (
    result.crisisDetected ||
    result.status === 'CRISIS_LOCKED' ||
    result.overallRiskLevel === 'CRISIS' ||
    Boolean('crisis' in result ? result.crisis : result.crisisProtocol)
  );
}

function Scores({ result }: { result: Result }) {
  return (
    <section className="wm-scores">
      <h2>Tus cinco áreas</h2>
      <p>Un arco más largo indica más malestar en esa área.</p>
      {areas.map((area, i) => {
        const score = result.dimensions.find((d) => d.dimension === area);
        const section = sections[i]!;
        const safety = area === 'ACUTE_RISK';
        return (
          <div className="wm-score" key={area}>
            <span
              className="wm-ring"
              style={{
                background:
                  'conic-gradient(' +
                  tones[i] +
                  ' ' +
                  (score?.normalizedPct ?? 0) +
                  '%, #e9eee9 0)',
              }}
            >
              <Image src={'/evaluacion/' + section.icon + '.svg'} alt="" width={30} height={30} />
            </span>
            <div>
              <strong>{section.title}</strong>
              <p>
                {!score
                  ? 'Sin datos'
                  : safety && score.rawScore === 0
                    ? 'Sin alerta en esta evaluación'
                    : levels[score.severity]}
              </p>
            </div>
            {!safety && score && (
              <span>
                <b>{score.rawScore}</b> / {score.maxScore}
              </span>
            )}
          </div>
        );
      })}
    </section>
  );
}

export function WellnessMap({ initial, http, onHistory, onGuide, onTool }: Props) {
  const id = typeof initial === 'string' ? initial : initial.screeningId;
  const [result, setResult] = useState<Result | null>(typeof initial === 'string' ? null : initial);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const waiting = result?.status === 'SCORED' && !needsHelp(result);
  const loaded = Boolean(result);

  // Keep the immediate result visible while the optional recommendation arrives.
  useEffect(() => {
    if (!result || result.status !== 'AI_FALLBACK' || needsHelp(result)) return;
    const recent = Date.now() - Date.parse(result.completedAt) < 60000;
    if (!recent && 'aiReport' in result) return;
    let active = true;
    const refresh = async () => {
      try {
        const detail = ScreeningDetailResponseSchema.parse(
          await http.get('/api/v1/screenings/' + encodeURIComponent(id)),
        );
        if (
          active &&
          detail.screeningId === id &&
          (detail.status === 'AI_COMPLETED' || !('aiReport' in result))
        )
          setResult(detail);
      } catch {
        // The original scores remain available offline.
      }
    };
    if (!('aiReport' in result)) void refresh();
    const timers = recent ? [4000, 12000].map((ms) => window.setTimeout(refresh, ms)) : [];
    return () => {
      active = false;
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [http, id, result]);

  useEffect(() => {
    if (loaded && !waiting) return;
    let active = true;
    const path = '/api/v1/screenings/' + encodeURIComponent(id);
    let stream: EventSource | undefined;
    let timeout: number | undefined;
    let checking = false;
    function stop() {
      stream?.close();
      window.clearTimeout(timeout);
    }
    async function refresh() {
      if (checking || !active) return;
      checking = true;
      stop();
      try {
        const detail = ScreeningDetailResponseSchema.parse(await http.get(path));
        if (!active) return;
        if (detail.screeningId !== id) throw new Error('Unexpected screening');
        setResult(detail);
        setFailed(waiting && detail.status === 'SCORED');
      } catch {
        if (active) setFailed(true);
      }
    }
    if (!loaded || typeof EventSource === 'undefined') {
      void refresh();
    } else {
      stream = new EventSource(path + '/stream');
      for (const event of ['ai.completed', 'ai.fallback', 'crisis.locked', 'error']) {
        stream.addEventListener(event, refresh);
      }
      timeout = window.setTimeout(refresh, 45000);
    }
    return () => {
      active = false;
      stop();
    };
  }, [http, id, loaded, waiting, attempt]);

  const retry = (
    <button
      className="wm-link"
      onClick={() => {
        setFailed(false);
        setAttempt((n) => n + 1);
      }}
    >
      Volver a consultar →
    </button>
  );
  if (!result)
    return (
      <section className="survey" role="status">
        {failed ? (
          <>
            <p>No pudimos recuperar esta evaluación.</p>
            {retry}
          </>
        ) : (
          'Cargando tu evaluación…'
        )}
        <button className="wm-link" onClick={onHistory}>
          Ver historial →
        </button>
      </section>
    );

  if (needsHelp(result)) {
    const protocol = 'crisis' in result ? result.crisis?.protocol : result.crisisProtocol;
    return (
      <section className="survey survey-detail" role="alert">
        <h1>Busca apoyo ahora</h1>
        {protocol?.safetySteps.map((step) => (
          <p key={step}>{step}</p>
        ))}
        {protocol?.emergencyContacts.map((contact) => (
          <div key={contact.id}>
            <strong>
              {contact.label}{' '}
              {contact.phone && <a href={'tel:' + contact.phone}>{contact.phone}</a>}{' '}
              {contact.option}
            </strong>
            <p>
              {contact.description} · {contact.availability}
            </p>
          </div>
        ))}
        <button className="home-primary" onClick={onGuide}>
          Ver ayuda disponible
        </button>
        <p>{protocol?.groundingBreathing}</p>
        <button className="wm-link" onClick={onHistory}>
          Ver historial →
        </button>
      </section>
    );
  }

  const report = 'aiReport' in result ? result.aiReport : null;
  const personalized = result.status === 'AI_COMPLETED' && report && !report.fallbackUsed;
  const tools: RecommendedToolCode[] = report?.recommendedTools.length
    ? [...new Set(report.recommendedTools)]
    : ['BREATHING', 'GROUNDING_54321'];
  const first = tools[0]!;
  const date = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone: 'America/Lima' });
  return (
    <article className="wellness-map">
      <header>
        <div>
          <h1>Tu mapa de bienestar</h1>
          <p>
            {date.format(new Date(result.completedAt))} · {totalQuestions} respuestas
          </p>
        </div>
        <button onClick={onHistory}>Ver historial →</button>
      </header>
      <div className="wm-panels">
        <Scores result={result} />
        <section className="wm-reading" aria-live="polite">
          <Image src="/evaluacion/sueno.svg" width={100} height={100} alt="" />
          <small>
            {failed
              ? 'Conexión interrumpida'
              : waiting
                ? 'En proceso'
                : personalized
                  ? 'Lectura con IA'
                  : 'Guía general'}
          </small>
          <h2>
            {waiting
              ? 'Tu evaluación ya se guardó'
              : personalized
                ? first === 'BREATHING'
                  ? 'Una pausa para descansar'
                  : 'Un momento para ti'
                : 'Tu evaluación está completa'}
          </h2>
          {waiting ? (
            <>
              <p>
                {failed
                  ? 'No pudimos actualizar tu orientación. Tus puntajes siguen disponibles.'
                  : 'Ya puedes revisar tus puntajes. Estamos preparando una lectura de tus respuestas y algunas ideas para tu día.'}
              </p>
              <div>
                <small>Mientras esperas</small>
                <p>Puedes volver a consultar esta evaluación desde tu historial.</p>
              </div>
              {failed ? retry : <span aria-hidden="true">●　●　●</span>}
            </>
          ) : (
            <>
              <p>
                {report?.empathicReflection ||
                  'La lectura personalizada no está disponible. Puedes consultar tus puntajes y explorar estas herramientas.'}
              </p>
              {!!report?.dimensionConnections.length && (
                <details>
                  <summary>Cómo se relacionan tus respuestas</summary>
                  {report.dimensionConnections.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </details>
              )}
              <div>
                <small>Para hoy</small>
                <p>
                  {report?.practicalNextStep ||
                    'Elige una actividad breve y haz una pausa entre dos tareas.'}
                </p>
              </div>
              <button className="wm-link" onClick={() => onTool(first)}>
                {resources[first][0]} →
              </button>
            </>
          )}
        </section>
      </div>
      <h2>{personalized ? 'Herramientas para ti' : 'Centro de calma'}</h2>
      <div className="wm-tools">
        {tools.map((code) => (
          <button key={code} onClick={() => onTool(code)}>
            <span aria-hidden="true">{resources[code][2]}</span>
            <span>
              <strong>{resources[code][0]}</strong>
              {resources[code][1]}
            </span>
            <span aria-hidden="true">→</span>
          </button>
        ))}
      </div>
      <footer>
        <strong>
          {report?.suggestUnschVisit
            ? 'Te sugerimos conversar con Bienestar'
            : '¿Prefieres hablar con alguien?'}
        </strong>
        <button className="wm-link" onClick={onGuide}>
          Ver ayuda presencial →
        </button>
        <a className="wm-link" href={'/pase?evaluacion=' + encodeURIComponent(id)}>
          Crear Pase Discreto →
        </a>
        <p>Estos resultados son orientativos. No reemplazan una valoración profesional.</p>
      </footer>
    </article>
  );
}
