'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { CreateCalmToolSessionRequest } from '@campusmente/contracts';

type StudyPlanData = NonNullable<CreateCalmToolSessionRequest['unblockerMeta']>;

const initialSteps: StudyPlanData['microSteps'] = [
  { label: 'Organizar las fuentes', durationMinutes: 15, completed: false },
  { label: 'Redactar la introducción', durationMinutes: 25, completed: false },
  { label: 'Revisar las referencias', durationMinutes: 15, completed: false },
];

export function StudyPlan({
  onFinish,
}: {
  onFinish: (data: Partial<CreateCalmToolSessionRequest>) => void;
}) {
  const [task, setTask] = useState('Preparar mi monografía');
  const [steps, setSteps] = useState(initialSteps);
  const [started, setStarted] = useState(false);
  const [running, setRunning] = useState(false);
  const [remainingMs, setRemainingMs] = useState(initialSteps[0]!.durationMinutes * 60_000);
  const [currentStarted, setCurrentStarted] = useState(false);
  const deadline = useRef(0);
  const sessionStartedAt = useRef<number | null>(null);
  const finished = useRef(false);
  const current = Math.max(
    0,
    steps.findIndex((step) => !step.completed),
  );
  const valid =
    task.trim().length >= 3 &&
    task.trim().length <= 200 &&
    steps.every(
      (step) =>
        step.label.trim().length >= 3 &&
        step.label.trim().length <= 140 &&
        Number.isInteger(step.durationMinutes) &&
        step.durationMinutes >= 15 &&
        step.durationMinutes <= 25,
    );
  const seconds = Math.ceil(remainingMs / 1000);
  const clock = `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;

  useEffect(() => {
    if (!running) return;
    const update = () => {
      const remaining = Math.max(0, deadline.current - Date.now());
      setRemainingMs(remaining);
      if (remaining === 0) setRunning(false);
    };
    const interval = window.setInterval(update, 250);
    return () => window.clearInterval(interval);
  }, [running]);

  function start() {
    if (!valid || finished.current || remainingMs <= 0) return;
    const duration = started ? remainingMs : steps[0]!.durationMinutes * 60_000;
    sessionStartedAt.current ??= Date.now();
    deadline.current = Date.now() + duration;
    setRemainingMs(duration);
    setStarted(true);
    setCurrentStarted(true);
    setRunning(true);
  }

  function pause() {
    setRemainingMs(Math.max(0, deadline.current - Date.now()));
    setRunning(false);
  }

  function finish(finalSteps = steps) {
    if (!valid || finished.current) return;
    finished.current = true;
    setRunning(false);
    onFinish({
      toolType: 'ACADEMIC_UNBLOCKER',
      completed: finalSteps.every((step) => step.completed),
      durationSeconds: Math.max(
        1,
        Math.min(7200, Math.floor((Date.now() - (sessionStartedAt.current ?? Date.now())) / 1000)),
      ),
      unblockerMeta: {
        overwhelmingTask: task.trim(),
        microSteps: finalSteps.map((step) => ({ ...step, label: step.label.trim() })),
      },
    });
  }

  function completeStep() {
    if (!currentStarted || finished.current) return;
    const nextSteps = steps.map((step, index) =>
      index === current ? { ...step, completed: true } : step,
    );
    setSteps(nextSteps);
    setRunning(false);
    setCurrentStarted(false);
    if (current === steps.length - 1) finish(nextSteps);
    else setRemainingMs(nextSteps[current + 1]!.durationMinutes * 60_000);
  }

  return (
    <section className="study-plan" aria-labelledby="study-plan-heading">
      <h1 id="study-plan-heading">Desbloqueo académico</h1>
      <p className="study-plan-intro">Divide una tarea grande en tres pasos de 15 a 25 minutos.</p>
      <div className="study-plan-grid">
        <form
          className="study-plan-card"
          onSubmit={(event) => {
            event.preventDefault();
            start();
          }}
        >
          <label className="study-plan-eyebrow" htmlFor="study-task">
            Tarea · {started ? 'Tu plan' : 'Ejemplo editable'}
          </label>
          <input
            className="study-plan-task"
            id="study-task"
            value={task}
            minLength={3}
            maxLength={200}
            required
            readOnly={started}
            onChange={(event) => setTask(event.target.value)}
          />
          <ol className="study-plan-steps">
            {steps.map((step, index) => (
              <li
                key={index}
                className={`${started && current === index ? 'is-active' : ''}${step.completed ? ' is-complete' : ''}`}
              >
                <span
                  className="study-plan-number"
                  aria-label={step.completed ? 'Completado' : undefined}
                >
                  {step.completed ? '✓' : index + 1}
                </span>
                <input
                  aria-label={`Microtarea ${index + 1}`}
                  value={step.label}
                  minLength={3}
                  maxLength={140}
                  required
                  readOnly={started}
                  onChange={(event) =>
                    setSteps((previous) =>
                      previous.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, label: event.target.value } : item,
                      ),
                    )
                  }
                />
                <label className="study-plan-duration">
                  <span className="study-plan-sr-only">
                    Duración del paso {index + 1} en minutos
                  </span>
                  <input
                    type="number"
                    min={15}
                    max={25}
                    step={1}
                    required
                    value={Number.isNaN(step.durationMinutes) ? '' : step.durationMinutes}
                    readOnly={started}
                    onChange={(event) =>
                      setSteps((previous) =>
                        previous.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, durationMinutes: event.target.valueAsNumber }
                            : item,
                        ),
                      )
                    }
                  />
                  <span>min</span>
                </label>
              </li>
            ))}
          </ol>
          <p className="study-plan-summary">
            3 pasos <span>·</span>{' '}
            {steps.reduce(
              (sum, step) =>
                sum + (Number.isFinite(step.durationMinutes) ? step.durationMinutes : 0),
              0,
            )}{' '}
            minutos en total
          </p>
          {!valid && (
            <p className="study-plan-validation" role="status">
              Escribe una tarea y tres pasos de al menos 3 caracteres, con duraciones de 15 a 25
              minutos.
            </p>
          )}
        </form>
        <aside className="study-plan-focus" aria-label="Tu paso actual">
          {started ? (
            <div className="study-plan-clock" role="timer" aria-label={`Tiempo restante: ${clock}`}>
              {clock}
            </div>
          ) : (
            <div className="study-plan-illustration">
              <Image src="/evaluacion/cansancio.svg" alt="" width={48} height={48} />
            </div>
          )}
          <h2>{started ? `Paso ${current + 1} de 3` : 'Empieza por uno'}</h2>
          <p className="study-plan-current">{steps[current]!.label}</p>
          {started && remainingMs === 0 && (
            <p className="study-plan-time-up" role="status">
              Terminó el tiempo. Marca el paso cuando lo hayas completado.
            </p>
          )}
          {started && (
            <button
              className="calm-primary"
              type="button"
              disabled={!currentStarted}
              onClick={completeStep}
            >
              Marcar como hecho <span aria-hidden="true">✓</span>
            </button>
          )}
          {(!started || remainingMs > 0) && (
            <button
              className={started ? 'study-plan-pause' : 'calm-primary'}
              type="button"
              disabled={!valid}
              onClick={running ? pause : start}
            >
              {!started
                ? 'Empezar el primer paso'
                : running
                  ? 'Pausar'
                  : currentStarted
                    ? 'Continuar'
                    : 'Empezar el siguiente paso'}
              {!started && <span aria-hidden="true"> →</span>}
            </button>
          )}
          <button
            className="study-plan-finish"
            type="button"
            disabled={!valid}
            onClick={() => finish()}
          >
            Terminar por ahora
          </button>
        </aside>
      </div>
    </section>
  );
}
