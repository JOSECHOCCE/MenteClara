import Image from 'next/image';
import { useState } from 'react';

const steps = [
  {
    number: '01',
    title: 'Responde',
    description: (
      <>
        Preguntas sobre tu bienestar
        <br />y vida universitaria.
      </>
    ),
  },
  {
    number: '02',
    title: 'Añade contexto',
    description: (
      <>
        Comparte lo que influye en ti,
        <br />
        si lo deseas.
      </>
    ),
  },
  {
    number: '03',
    title: 'Recibe orientación',
    description: (
      <>
        Conoce tus resultados
        <br />y próximos pasos.
      </>
    ),
  },
];

export function AssessmentIntro({
  onStart,
  onGuide,
  onHistory,
}: {
  onStart: () => void;
  onGuide: () => void;
  onHistory?: () => void;
}) {
  const [motionPaused, setMotionPaused] = useState(false);
  return (
    <div className="assessment-intro">
      <section className="assessment-intro-hero" aria-labelledby="assessment-title">
        <div className="assessment-intro-copy">
          <span className="assessment-intro-eyebrow">UN ESPACIO PARA TI</span>
          <h1 id="assessment-title">
            Conoce cómo te
            <br />
            has sentido.
          </h1>
          <p>
            Un espacio para reflexionar sobre tu
            <br className="assessment-desktop-break" /> bienestar y encontrar orientación.
          </p>
          <button type="button" className="home-primary assessment-intro-start" onClick={onStart}>
            Comenzar evaluación <span aria-hidden="true">→</span>
          </button>
          {onHistory && (
            <button className="wm-link" onClick={onHistory}>
              Ver historial →
            </button>
          )}
          <small>Tus respuestas son personales y se tratan con confidencialidad.</small>
        </div>
        <div className="assessment-intro-art">
          <div
            className={`assessment-intro-visual${motionPaused ? ' is-paused' : ''}`}
            aria-hidden="true"
          >
            <Image
              className="assessment-student"
              src="/evaluacion/estudiante.png"
              alt=""
              fill
              sizes="(max-width: 760px) 100vw, 500px"
              priority
            />
            <Image
              className="assessment-blink"
              src="/evaluacion/estudiante-parpadeo.png"
              alt=""
              fill
              sizes="(max-width: 760px) 100vw, 500px"
              priority
            />
            <Image
              className="assessment-symbol assessment-symbol-sleep"
              src="/evaluacion/estudiante.png"
              alt=""
              fill
              sizes="(max-width: 760px) 100vw, 500px"
            />
            <Image
              className="assessment-symbol assessment-symbol-mood"
              src="/evaluacion/estudiante.png"
              alt=""
              fill
              sizes="(max-width: 760px) 100vw, 500px"
            />
            <Image
              className="assessment-symbol assessment-symbol-study"
              src="/evaluacion/estudiante.png"
              alt=""
              fill
              sizes="(max-width: 760px) 100vw, 500px"
            />
          </div>
          <button
            type="button"
            className="assessment-motion-toggle"
            aria-pressed={motionPaused}
            onClick={() => setMotionPaused((paused) => !paused)}
          >
            {motionPaused ? 'Reanudar animación' : 'Pausar animación'}
          </button>
        </div>
      </section>
      <section className="assessment-how" aria-labelledby="assessment-how-title">
        <h2 id="assessment-how-title">CÓMO FUNCIONA</h2>
        <ol className="assessment-steps">
          {steps.map((step) => (
            <li key={step.number}>
              <span className="assessment-step-number">{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>
      </section>
      <p className="assessment-disclaimer">
        Esta evaluación brinda orientación; no reemplaza una valoración profesional.
      </p>
      <button type="button" className="assessment-guide" onClick={onGuide}>
        ¿Necesitas apoyo? · Ver ayuda disponible <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}
