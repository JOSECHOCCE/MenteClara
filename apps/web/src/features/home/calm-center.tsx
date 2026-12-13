'use client';

import Image from 'next/image';
import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalmToolTypeSchema,
  CognitiveReframerRequestSchema,
  CognitiveReframerResponseSchema,
  CreateCalmToolSessionRequestSchema,
  CreateCalmToolSessionResponseSchema,
  type CalmToolType,
  type CognitiveReframerResponse,
  type CreateCalmToolSessionRequest,
  type CrisisContainmentProtocolDto,
} from '@campusmente/contracts';
import { ApiClientError, type createHttpClient } from '../../lib/api/http-client';
import { Breathing, Grounding } from './calm-practices';
import { StudyPlan } from './study-plan';

type Props = {
  sound?: boolean;
  initialTool?: CalmToolType | undefined;
  http: ReturnType<typeof createHttpClient>;
  onGuide: () => void;
};
const tools = {
  BREATHING: [
    'Respira un momento',
    'Respiración',
    'Sigue el movimiento de la flor y respira a tu ritmo.',
    '',
  ],
  GROUNDING_54321: [
    'Vuelve al presente',
    'Cinco sentidos',
    'Usa tus sentidos para conectar con lo que te rodea.',
    'animo',
  ],
  COGNITIVE_REFRAMER: [
    'Ordena tus ideas',
    'Reflexión guiada',
    'Explora un pensamiento que te preocupa desde otra perspectiva.',
    'ansiedad',
  ],
  ACADEMIC_UNBLOCKER: [
    'Desbloqueo académico',
    'Plan de estudio',
    'Divide una tarea pendiente en tres pasos manejables.',
    'cansancio',
  ],
} as const;

function Art({ tool }: { tool: CalmToolType }) {
  const icon = tools[tool][3];
  return icon ? (
    <span className="calm-orbit">
      <Image src={'/evaluacion/' + icon + '.svg'} alt="" width={94} height={94} />
    </span>
  ) : (
    <span className="calm-bloom" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <i key={i} style={{ transform: 'rotate(' + 45 * i + 'deg) translateY(-48%)' }} />
      ))}
    </span>
  );
}

function Rating({
  tool,
  final,
  busy,
  onNext,
}: {
  tool: CalmToolType;
  final: boolean;
  busy: boolean;
  onNext: (level: number | null) => void;
}) {
  const [value, setValue] = useState<number | null>(null);
  return (
    <section className="calm-rating">
      <Art tool={final ? 'BREATHING' : tool} />
      <small>{final ? 'Al terminar' : tools[tool][0]}</small>
      <h1>{final ? '¿Cómo te sientes ahora?' : 'Antes de empezar, ¿cómo estás?'}</h1>
      <p>Si quieres, marca cuánto malestar sientes en este momento.</p>
      <div className="calm-levels" role="radiogroup" aria-label="Nivel de malestar">
        {Array.from({ length: 10 }, (_, i) => (
          <label key={i}>
            <input
              type="radio"
              name="level"
              checked={value === i + 1}
              onChange={() => setValue(i + 1)}
              disabled={busy}
            />
            <span>{i + 1}</span>
          </label>
        ))}
      </div>
      <div className="calm-extremes">
        <span>Sin malestar</span>
        <span>Malestar muy intenso</span>
      </div>
      <p role="status">
        {busy ? 'Guardando…' : value ? 'Nivel elegido: ' + value + ' de 10' : 'Sin selección'}
      </p>
      <div className="calm-buttons">
        <button className="calm-secondary" disabled={busy} onClick={() => onNext(null)}>
          Omitir valoración
        </button>
        <button className="calm-primary" disabled={busy || !value} onClick={() => onNext(value)}>
          {final ? 'Volver al centro' : 'Empezar ejercicio →'}
        </button>
      </div>
    </section>
  );
}

function Journal({
  result,
  busy,
  onSubmit,
  onFinish,
}: {
  result: CognitiveReframerResponse | null;
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onFinish: () => void;
}) {
  const r = result?.reframe;
  return (
    <section className="calm-journal">
      <aside>
        <Art tool="COGNITIVE_REFRAMER" />
        <h1>Ordena tus ideas</h1>
        <p>
          {r
            ? 'Tú decides si esta perspectiva te sirve. Puedes dejarla de lado.'
            : 'Explora lo que te preocupa sin juzgarte. Evita incluir nombres u otros datos personales.'}
        </p>
      </aside>
      {r ? (
        <div aria-live="polite">
          <small>{result?.fallbackUsed ? 'Guía general' : 'Otra perspectiva · IA'}</small>
          <h2>¿Hay otra forma de verlo?</h2>
          <p>{r.compassionateValidation}</p>
          <blockquote>{r.balancedReframe}</blockquote>
          <h3>Para reflexionar</h3>
          <p>{r.socraticQuestion}</p>
          <p>{r.concreteMicroAction}</p>
          <button className="calm-primary" onClick={onFinish}>
            Terminar →
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit}>
          <small>Tu experiencia</small>
          <label>
            ¿Qué pasó?
            <textarea
              required
              name="situation"
              minLength={5}
              maxLength={350}
              placeholder="Describe la situación en pocas palabras."
            />
          </label>
          <label>
            ¿Qué pensaste en ese momento?
            <textarea required name="automaticThought" minLength={5} maxLength={350} />
          </label>
          <label>
            ¿Qué patrón reconoces?
            <select name="identifiedBias">
              <option value="OTHER">Otro o no estoy seguro</option>
              <option value="CATASTROPHIZING">Estoy anticipando lo peor</option>
              <option value="ALL_OR_NOTHING">Lo veo como todo o nada</option>
              <option value="MIND_READING">Supongo lo que otros piensan</option>
              <option value="OVERGENERALIZATION">Creo que siempre pasará lo mismo</option>
              <option value="PERSONALIZATION">Me atribuyo toda la responsabilidad</option>
            </select>
          </label>
          <p>
            Al continuar, tu reflexión se guardará cifrada y podrá procesarse con IA para sugerir
            otra perspectiva.
          </p>
          <button className="calm-primary" disabled={busy}>
            {busy ? 'Preparando…' : 'Explorar otra mirada →'}
          </button>
        </form>
      )}
    </section>
  );
}

export function CalmCenter({ initialTool, http, onGuide, sound = false }: Props) {
  const router = useRouter();
  const [tool, setTool] = useState(initialTool);
  const [stage, setStage] = useState<'before' | 'practice' | 'after'>('before');
  const [before, setBefore] = useState<number | null>(null);
  const [meta, setMeta] = useState<Partial<CreateCalmToolSessionRequest>>({});
  const [journal, setJournal] = useState<CognitiveReframerResponse | null>(null);
  const [crisis, setCrisis] = useState<CrisisContainmentProtocolDto | null | undefined>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(0);

  function navigate(next: 'before' | 'practice' | 'after') {
    setStage(next);
    setError('');
    window.scrollTo(0, 0);
  }
  function home() {
    setJournal(null);
    setCrisis(undefined);
    setTool(undefined);
    setBefore(null);
    setMeta({});
    navigate('before');
    if (initialTool) router.replace('/calma');
  }
  function finish(data: Partial<CreateCalmToolSessionRequest> = {}) {
    setMeta({
      durationSeconds: Math.max(
        1,
        Math.min(7200, Math.round((Date.now() - started.current) / 1000)),
      ),
      ...data,
    });
    navigate('after');
  }
  async function request(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 401) router.replace('/login');
      else if (e instanceof ApiClientError && e.errorCode === 'CONSENT_REQUIRED')
        router.replace('/consentimiento');
      else setError('No pudimos confirmar el envío. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  }
  function reflect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = CognitiveReframerRequestSchema.safeParse({
      ...Object.fromEntries(new FormData(event.currentTarget)),
      preDistressLevel: before,
      durationSeconds: Math.min(
        3600,
        Math.max(1, Math.round((Date.now() - started.current) / 1000)),
      ),
    });
    if (!body.success) {
      setError('Escribe al menos cinco caracteres en cada respuesta.');
      return;
    }
    void request(async () => {
      const response = CognitiveReframerResponseSchema.parse(
        await http.post('/api/v1/calm-tools/cognitive-reframer', body.data),
      );
      if (response.crisisDetected || response.crisisProtocol) setCrisis(response.crisisProtocol);
      else if (response.reframe && response.sessionId) setJournal(response);
      else setError('No se pudo generar una perspectiva en este momento.');
      window.scrollTo(0, 0);
    });
  }
  function save(postDistressLevel: number | null) {
    void request(async () => {
      if (journal?.sessionId) {
        if (postDistressLevel !== null)
          await http.post('/api/v1/calm-tools/sessions/' + journal.sessionId + '/rating', {
            postDistressLevel,
          });
      } else {
        const body = CreateCalmToolSessionRequestSchema.parse({
          ...meta,
          toolType: tool,
          preDistressLevel: before,
          postDistressLevel,
        });
        const response = CreateCalmToolSessionResponseSchema.parse(
          await http.post('/api/v1/calm-tools/sessions', body),
        );
        if (response.crisisDetected || response.crisisProtocol) {
          setCrisis(response.crisisProtocol);
          window.scrollTo(0, 0);
          return;
        }
      }
      home();
    });
  }
  return (
    <div className="calm">
      {!tool ? (
        <>
          <h1>Centro de calma</h1>
          <p className="calm-sub">¿Qué necesitas en este momento?</p>
          <div className="calm-grid">
            {CalmToolTypeSchema.options.map((code) => {
              const [title, kind, description] = tools[code];
              return (
                <button
                  key={code}
                  className="calm-card"
                  onClick={() => {
                    setTool(code);
                    navigate('before');
                  }}
                >
                  <small>{kind}</small>
                  <strong>{title}</strong>
                  <span>{description}</span>
                  <b>Empezar →</b>
                  <Art tool={code} />
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <button className="calm-back" disabled={busy} onClick={home}>
            ← Centro de calma
          </button>
          {crisis !== undefined ? (
            <section className="calm-support" role="alert">
              <h1>Busca apoyo ahora</h1>
              {crisis?.safetySteps.map((step) => (
                <p key={step}>{step}</p>
              ))}
              {crisis?.emergencyContacts.map((c) => (
                <div key={c.id}>
                  <strong>
                    {c.label} {c.phone && <a href={'tel:' + c.phone}>{c.phone}</a>} {c.option}
                  </strong>
                  <p>
                    {c.description} · {c.availability}
                  </p>
                </div>
              ))}
              <button className="calm-primary" onClick={onGuide}>
                Ver ayuda disponible
              </button>
              <p>{crisis?.groundingBreathing}</p>
            </section>
          ) : stage !== 'practice' ? (
            <Rating
              key={stage}
              tool={tool}
              final={stage === 'after'}
              busy={busy}
              onNext={
                stage === 'after'
                  ? save
                  : (value) => {
                      setBefore(value);
                      started.current = Date.now();
                      navigate('practice');
                    }
              }
            />
          ) : tool === 'BREATHING' ? (
            <Breathing sound={sound} onFinish={finish} />
          ) : tool === 'GROUNDING_54321' ? (
            <Grounding onFinish={finish} />
          ) : tool === 'ACADEMIC_UNBLOCKER' ? (
            <StudyPlan onFinish={finish} />
          ) : (
            <Journal result={journal} busy={busy} onSubmit={reflect} onFinish={() => finish()} />
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
      {(!tool || stage === 'after') && crisis === undefined && (
        <footer>
          <strong>También puedes conversar con alguien.</strong>
          <button className="calm-secondary" onClick={onGuide}>
            Ver ayuda presencial →
          </button>
        </footer>
      )}
    </div>
  );
}
