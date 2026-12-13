'use client';

import { useEffect, useReducer, useState } from 'react';
import type { CreateCalmToolSessionRequest } from '@campusmente/contracts';

type PracticeProps = { onFinish: (data: Partial<CreateCalmToolSessionRequest>) => void };
type BreathingState = { elapsedSeconds: number; running: boolean };

export function breathingReducer(
  state: BreathingState,
  action: 'tick' | 'toggle' | 'repeat',
): BreathingState {
  if (action === 'repeat') return { ...state, running: state.elapsedSeconds < 960 };
  if (action === 'toggle')
    return { ...state, running: !state.running && state.elapsedSeconds < 960 };
  if (!state.running) return state;
  const elapsedSeconds = state.elapsedSeconds + 1;
  return { elapsedSeconds, running: elapsedSeconds % 64 !== 0 && elapsedSeconds < 960 };
}

export function breathingResult(elapsedSeconds: number): Partial<CreateCalmToolSessionRequest> {
  const cyclesCompleted = Math.min(60, Math.floor(elapsedSeconds / 16));
  return {
    completed: elapsedSeconds >= 64,
    ...(cyclesCompleted > 0
      ? { breathingMeta: { pattern: 'BOX_4444' as const, cyclesCompleted } }
      : {}),
  };
}

export function Breathing({ onFinish, sound = false }: PracticeProps & { sound?: boolean }) {
  const [state, dispatch] = useReducer(breathingReducer, { elapsedSeconds: 0, running: true });
  useEffect(() => {
    if (!state.running) return;
    const timer = window.setInterval(() => dispatch('tick'), 1000);
    return () => window.clearInterval(timer);
  }, [state.running]);
  const phase = Math.floor((state.elapsedSeconds % 16) / 4);
  useEffect(() => {
    if (!sound || !state.running || (phase !== 0 && phase !== 2) || !window.AudioContext) return;
    const context = new AudioContext();
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.frequency.value = phase === 0 ? 523 : 392;
    gain.gain.setValueAtTime(0.001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.055, context.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.65);
    tone.connect(gain).connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + 0.7);
    return () => {
      void context.close();
    };
  }, [phase, sound, state.running]);
  const finished = state.elapsedSeconds > 0 && state.elapsedSeconds % 64 === 0 && !state.running;
  const labels = ['Inhala', 'Mantén', 'Exhala', 'Descansa'];

  return (
    <section className="calm-breathing" aria-label="Respiración guiada">
      <p className="calm-practice-eyebrow">RESPIRA UN MOMENTO</p>
      <p className="calm-breathing-rhythm">
        Ritmo cuadrado <span>·</span> 4 / 4 / 4 / 4 <span>·</span> 16 segundos
      </p>
      <div
        className={`calm-flower calm-flower-phase-${phase}${state.running ? '' : ' calm-flower-paused'}`}
        aria-hidden="true"
      >
        <div className="calm-flower-rings" />
        <div className="calm-flower-petals">
          {Array.from({ length: 8 }, (_, index) => (
            <i key={index} style={{ rotate: `${index * 45}deg` }} />
          ))}
          <div className="calm-flower-inner">
            {Array.from({ length: 8 }, (_, index) => (
              <i key={index} style={{ rotate: `${index * 45 + 22.5}deg` }} />
            ))}
          </div>
        </div>
        <strong>{finished ? 'Muy bien' : !state.running ? 'En pausa' : labels[phase]}</strong>
      </div>
      <p className="calm-breathing-guidance" role="status" aria-live="polite">
        {finished
          ? 'Completaste cuatro ciclos. Puedes repetir o terminar.'
          : !state.running
            ? 'Tómate tu tiempo. Continúa cuando lo necesites.'
            : 'Respira sin forzar. Puedes parar cuando quieras.'}
      </p>
      <p className="calm-breathing-count">
        {Math.floor(state.elapsedSeconds / 16)} ciclos completados
        {state.running ? ` · ${labels[phase]} ${4 - (state.elapsedSeconds % 4)}` : ''}
      </p>
      <div className="calm-practice-actions">
        <button
          className="calm-secondary"
          disabled={state.elapsedSeconds >= 960}
          onClick={() => dispatch(finished ? 'repeat' : 'toggle')}
        >
          {finished ? 'Repetir' : state.running ? 'Pausar' : 'Continuar'}
        </button>
        <button
          className="calm-primary"
          onClick={() => onFinish(breathingResult(state.elapsedSeconds))}
        >
          Terminar <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}

const senses = [
  {
    name: 'VISTA',
    count: 5,
    title: 'Mira cinco cosas a tu alrededor.',
    hint: 'Puede ser la luz de una ventana, una planta o el color de tu cuaderno.',
  },
  {
    name: 'TACTO',
    count: 4,
    title: 'Siente cuatro cosas que puedas tocar.',
    hint: 'Nota la textura de tu ropa, el apoyo de la silla o tus pies en el suelo.',
  },
  {
    name: 'OÍDO',
    count: 3,
    title: 'Escucha tres sonidos a tu alrededor.',
    hint: 'Presta atención a los sonidos cercanos y a los que llegan desde más lejos.',
  },
  {
    name: 'OLFATO',
    count: 2,
    title: 'Reconoce dos aromas.',
    hint: 'Respira con suavidad. Puedes acercarte a algo con un aroma familiar.',
  },
  {
    name: 'GUSTO',
    count: 1,
    title: 'Nota un sabor.',
    hint: 'Observa el sabor en tu boca o toma un pequeño sorbo de agua.',
  },
];

export function groundingResult(steps: boolean[]): Partial<CreateCalmToolSessionRequest> {
  const completedStepsCount = steps.filter(Boolean).length;
  return {
    completed: completedStepsCount === 5,
    ...(completedStepsCount > 0 ? { groundingMeta: { completedStepsCount } } : {}),
  };
}

export function Grounding({ onFinish }: PracticeProps) {
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState<boolean[]>([false, false, false, false, false]);
  const sense = senses[step]!;
  function advance(didComplete: boolean) {
    const next = completed.map((value, index) => (index === step ? didComplete : value));
    setCompleted(next);
    if (step === senses.length - 1) onFinish(groundingResult(next));
    else setStep(step + 1);
  }

  return (
    <section className="calm-grounding" aria-label="Técnica de los cinco sentidos">
      <header className="calm-grounding-heading">
        <h1>Vuelve al presente</h1>
        <span>Paso {step + 1} de 5</span>
      </header>
      <ol className="calm-grounding-progress" aria-label="Progreso">
        {senses.map((item, index) => (
          <li
            key={item.name}
            className={index <= step ? 'is-current' : ''}
            aria-current={index === step ? 'step' : undefined}
          >
            <span>
              {item.name}:{' '}
              {completed[index] ? 'completado' : index < step ? 'omitido' : 'pendiente'}
            </span>
          </li>
        ))}
      </ol>
      <div className="calm-sense-card" key={sense.name}>
        <div className="calm-sense-number" aria-hidden="true">
          <span>{sense.count}</span>
        </div>
        <div className="calm-sense-copy" aria-live="polite">
          <p className="calm-practice-eyebrow">{sense.name}</p>
          <h2>{sense.title}</h2>
          <p>{sense.hint}</p>
          <div className="calm-sense-dots" aria-hidden="true">
            {Array.from({ length: sense.count }, (_, index) => (
              <i key={index} />
            ))}
          </div>
        </div>
      </div>
      <div className="calm-grounding-actions">
        <div className="calm-grounding-text-actions">
          {step > 0 && <button onClick={() => setStep(step - 1)}>← Anterior</button>}
          <button onClick={() => advance(false)}>Omitir este paso</button>
        </div>
        <button className="calm-primary" onClick={() => advance(true)}>
          {step === 4 ? 'Terminar' : 'Siguiente'} <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}
