import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { CreateScreeningResponse } from '@campusmente/contracts';
import { ApiClientError, type createHttpClient } from '../../lib/api/http-client';
import { sections, submitAssessment, totalQuestions } from './assessment-data';

type Props = {
  http: ReturnType<typeof createHttpClient>;
  onGuide: () => void;
  onSaved: (result: CreateScreeningResponse) => void;
};

function SectionName({ index }: { index: number }) {
  const section = sections[index]!;
  return (
    <div className="survey-name">
      <Image
        src={'/evaluacion/' + section.icon + '.svg'}
        alt=""
        width={58}
        height={58}
        style={{ backgroundColor: section.color }}
      />
      <strong>
        {section.title} {section.code && <small>· {section.code}</small>}
      </strong>
    </div>
  );
}

function Progress({ count, total }: { count: number; total: number }) {
  return (
    <div className="survey-progress" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < count ? 'filled' : ''} />
      ))}
    </div>
  );
}

export function AssessmentFlow({ http, onGuide, onSaved }: Props) {
  const router = useRouter();
  const [answers, setAnswers] = useState<number[][]>(() => sections.map(() => []));
  const [active, setActive] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const answered = answers.reduce((sum, row) => sum + row.length, 0);
  const completed = sections.filter((s, i) => answers[i]!.length === s.questions.length).length;
  const needsSupport = (answers[0]![8] ?? 0) > 0 || answers[4]![0] === 1;
  const support = needsSupport && (
    <div role="alert" className="survey-support">
      Puedes pedir apoyo sin terminar la evaluación.{' '}
      <button onClick={onGuide}>Ver ayuda disponible</button>
    </div>
  );

  function go(index: number | null, position = 0) {
    setActive(index);
    setStep(position);
    setError('');
    window.scrollTo(0, 0);
  }

  async function save() {
    if (saving || completed !== sections.length) return;
    setSaving(true);
    setError('');
    try {
      const response = await submitAssessment(http, answers);
      setAnswers(sections.map(() => []));
      window.scrollTo(0, 0);
      onSaved(response);
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 401) router.replace('/login');
      else if (e instanceof ApiClientError && e.errorCode === 'CONSENT_REQUIRED')
        router.replace('/consentimiento');
      else
        setError(
          'No pudimos confirmar el envío. Revisa tu historial antes de volver a intentarlo.',
        );
    } finally {
      setSaving(false);
    }
  }

  if (active !== null) {
    const section = sections[active]!;
    const total = section.questions.length;
    const selected = answers[active]![step];
    return (
      <section className="survey survey-detail">
        <button className="survey-link" onClick={() => go(null)}>
          ← Volver a las secciones
        </button>
        <div className="survey-row">
          <SectionName index={active} />
          <b>
            Pregunta {step + 1} de {total}
          </b>
        </div>
        <Progress count={step + 1} total={total} />
        <p>{section.prompt}</p>
        <h1 id="survey-title" aria-live="polite">
          {section.questions[step]}
        </h1>
        <div className="survey-options" role="radiogroup" aria-labelledby="survey-title" key={step}>
          {section.options.map((option, value) => (
            <label key={option}>
              <input
                type="radio"
                name="answer"
                checked={selected === value}
                onChange={() => {
                  const row = [...answers[active]!];
                  row[step] = value;
                  setAnswers(answers.map((previous, i) => (i === active ? row : previous)));
                }}
              />
              {option}
            </label>
          ))}
        </div>
        {support}
        <div className="survey-row">
          {step > 0 ? (
            <button className="survey-link" onClick={() => go(active, step - 1)}>
              ← Anterior
            </button>
          ) : (
            <span>{selected === undefined && 'Elige una respuesta para continuar.'}</span>
          )}
          <button
            className="home-primary"
            disabled={selected === undefined}
            onClick={() => (step + 1 === total ? go(null) : go(active, step + 1))}
          >
            {step + 1 === total ? 'Finalizar sección' : 'Siguiente'} →
          </button>
        </div>
      </section>
    );
  }

  const next = sections.findIndex((s, i) => answers[i]!.length < s.questions.length);
  return (
    <section className="survey">
      <header className="survey-row">
        <div>
          <h1>Mi evaluación</h1>
          <p>Elige una sección. Puedes ir a tu ritmo.</p>
        </div>
        <div className="survey-count" role="status">
          <div className="survey-row">
            Secciones completadas{' '}
            <b>
              {completed} de {sections.length}
            </b>
          </div>
          <Progress count={completed} total={sections.length} />
          {answered} de {totalQuestions} preguntas respondidas
        </div>
      </header>
      {support}
      {sections.map((section, i) => {
        const count = answers[i]!.length;
        const total = section.questions.length;
        const done = count === total;
        const action = done ? 'Revisar' : count ? 'Continuar' : 'Comenzar';
        return (
          <button
            key={section.icon}
            disabled={saving}
            className={'survey-card' + (i === next ? ' current' : '')}
            onClick={() => go(i, done ? 0 : count)}
          >
            <div>
              <SectionName index={i} />
              <p>{section.description}</p>
            </div>
            <span>
              {done
                ? 'Completada'
                : count
                  ? count + ' de ' + total
                  : total === 1
                    ? '1 pregunta'
                    : total + ' preguntas'}
            </span>
            <span className="survey-action">{action} →</span>
          </button>
        );
      })}
      {error && <p role="alert">{error}</p>}
      {next === -1 ? (
        <button className="home-primary" disabled={saving} onClick={save}>
          {saving ? 'Enviando…' : 'Enviar evaluación'}
        </button>
      ) : (
        <p>
          Completa las cinco secciones para enviar tu evaluación. Si sales de esta página, perderás
          las respuestas sin enviar.
        </p>
      )}
    </section>
  );
}
