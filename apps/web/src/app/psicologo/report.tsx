import type { ContextPassClinicalSnapshot } from '@campusmente/contracts';
import { hasAlert } from './pass-desk';

const dimensions = {
  ANXIETY: ['Ansiedad', '/psychology/05bbf55ce13995fe.svg', '#60947e'],
  MOOD: ['Estado de ánimo', '/psychology/64971ad0fb46ac5e.svg', '#5687ac'],
  SLEEP: ['Sueño', '/psychology/533381b9bd53e240.svg', '#797dbb'],
  ACADEMIC_BURNOUT: ['Agotamiento académico', '/psychology/4e779c8fd90a4066.svg', '#c17e46'],
  ACUTE_RISK: ['Seguridad personal', '/psychology/1f26b2dd494f13c9.svg', '#20543f'],
};

export function Report({
  data,
  guide,
  prepare,
}: {
  data: ContextPassClinicalSnapshot;
  guide: boolean;
  prepare: () => void;
}) {
  const alert = hasAlert(data);
  const { psychologistBrief: brief, recentCheckins: week } = data;
  const metrics = [
    ['Ánimo', '/psychology/5598b3f192e48126.svg', week.averages.mood],
    ['Sueño', '/psychology/6b4080d21059e882.svg', week.averages.sleep],
    ['Carga académica', '/psychology/50f76029d8e8bb9f.svg', week.averages.academicLoad],
  ] as const;
  if (guide && !alert)
    return (
      <>
        <section className="mint line">
          <div>
            <small>Pregunta sugerida</small>
            <h2>¿Cómo han influido tus preocupaciones recientes en tu día a día?</h2>
          </div>
          <img src={'/psychology/5812fd733450129f.svg'} alt="" />
        </section>
        <div className="pair results">
          <section className="card">
            <h2>Temas para explorar</h2>
            {[
              '¿Qué te preocupa más en este momento?',
              '¿Qué has intentado para sentirte mejor?',
              '¿Con qué apoyos cuentas dentro y fuera de la universidad?',
            ].map((question, i) => (
              <p className="topic" key={question}>
                <b style={{ backgroundImage: 'url(/psychology/5fd860160c6e27d9.svg)' }}>{i + 1}</b>
                {question}
              </p>
            ))}
          </section>
          <section className="blue">
            <img alt="" src={'/psychology/bc2eff4a5ebf7e6f.svg'} />
            <h2>{brief ? 'Enfoque sugerido por IA' : 'Guía general'}</h2>
            <p>
              {brief?.suggestedInterviewFocus ??
                'No hay un resumen de IA disponible. Adapta las preguntas a lo que comparta el estudiante.'}
            </p>
            {brief?.contextualObservations.map((item, i) => (
              <p key={i}>{item}</p>
            ))}
          </section>
        </div>
      </>
    );
  return (
    <>
      {alert ? (
        <section className="warning">
          <img alt="" src={'/psychology/ee2fa95a4e3b0fab.svg'} />
          <h2>Alerta de seguridad en la evaluación</h2>
          <p>
            Valora la seguridad actual del estudiante y aplica el protocolo institucional que
            corresponda. La alerta refleja lo registrado en la evaluación y no determina por sí sola
            el riesgo actual.
          </p>
        </section>
      ) : (
        <section className="mint line">
          <div>
            <small>Factores seleccionados por el estudiante</small>
            <h3>
              {data.triggersSelected.map((t) => t.replaceAll('_', ' ')).join(', ') ||
                'Sin factores seleccionados'}
            </h3>
          </div>
          <button onClick={prepare}>Preparar entrevista →</button>
        </section>
      )}
      <div className="pair results">
        <section className="card">
          <h2>Resultados de la evaluación</h2>
          {data.dimensions.map((d) => {
            const [label, icon, color] = dimensions[d.dimension];
            const safety = d.dimension === 'ACUTE_RISK';
            return (
              <div className="score" key={d.dimension}>
                <img
                  alt=""
                  src={
                    alert && d.dimension === 'ANXIETY' ? '/psychology/136d020da9dddd6e.svg' : icon
                  }
                />
                {label}
                {!safety && (
                  <meter aria-label={label} max={100} value={d.normalizedPct} style={{ color }} />
                )}
                <b>
                  {safety
                    ? alert
                      ? 'Alerta registrada'
                      : d.rawScore + ' / ' + d.maxScore
                    : d.rawScore + ' / ' + d.maxScore}
                </b>
              </div>
            );
          })}
          <p>Resultados orientativos. Requieren valoración profesional.</p>
        </section>
        <section className="blue">
          <h2>Últimos 7 días</h2>
          <p>{week.entriesCount} registros al generar el pase</p>
          {metrics.map(([label, icon, num]) => (
            <div className="score" key={label}>
              <img alt="" src={icon} />
              {label}
              <b>{num === null ? 'Sin datos' : num.toFixed(1).replace('.', ',') + ' / 5'}</b>
            </div>
          ))}
          <p>
            {week.deteriorationAlert.triggered
              ? week.deteriorationAlert.recommendation || 'Se registró una alerta de deterioro.'
              : 'Un valor alto indica mejor ánimo, mejor descanso o mayor carga académica, según el indicador.'}
          </p>
        </section>
      </div>
    </>
  );
}
