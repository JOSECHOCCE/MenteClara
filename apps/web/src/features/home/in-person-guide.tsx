import Image from 'next/image';
import { useEffect, useState } from 'react';
import type { createStudentHomeApi } from '../../lib/api/student-home-api';

type Api = ReturnType<typeof createStudentHomeApi>;
type Guide = Awaited<ReturnType<Api['guide']>>;

const steps = [
  {
    label: 'Residencia',
    title: 'Llega a la residencia',
    summary:
      'Dirígete a la Residencia Universitaria de la UNSCH en Ayacucho. Al llegar, pregunta por la sala de citas.',
    instructionsMd: 'La fachada de la ilustración es referencial.',
    image: '/ayuda/01-residencia.png',
    alt: 'Entrada ilustrada de la residencia universitaria',
  },
  {
    label: 'Cita',
    title: 'Solicita tu cita',
    summary:
      'En la sala de citas, indica qué servicio necesitas y dicta tus datos. El encargado los anotará y llevará tu historia clínica a Enfermería.',
    instructionsMd: 'La misma persona registra las citas de todos los servicios.',
    image: '/ayuda/02-cita-interior.png',
    alt: 'Una estudiante dicta sus datos al encargado de citas dentro del salón',
  },
  {
    label: 'Enfermería',
    title: 'Pasa por triaje',
    summary:
      'Espera a que te llamen por orden de llegada. En Enfermería te tomarán la presión y la temperatura.',
    instructionsMd: 'Si es tu primera visita, también medirán tu talla y peso.',
    image: '/ayuda/03-triaje.png',
    alt: 'Una enfermera toma la presión de la estudiante',
  },
  {
    label: 'Consulta',
    title: 'Acude a tu consulta',
    summary:
      'Después del triaje, dirígete a Psicología o al servicio que solicitaste. La atención es ese mismo día.',
    instructionsMd: 'Ya conoces el recorrido. Puedes volver a cualquier paso.',
    image: '/ayuda/04-psicologia.png',
    alt: 'La estudiante conversa con una psicóloga',
  },
];

export function InPersonGuide({ api, embedded = false }: { api: Api; embedded?: boolean }) {
  const [index, setIndex] = useState(0);
  const [guide, setGuide] = useState<Guide | null>(null);
  useEffect(() => {
    let active = true;
    // Keep the illustrated instructions available even when the public service is offline.
    void api
      .guide()
      .then((result) => {
        if (active) setGuide(result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [api]);

  // Older demo installations describe a different walk-in service at Pampa del Arco.
  const status = guide?.status;
  const legacy =
    status?.locationName === 'Bienestar Universitario UNSCH — Servicio de Psicopedagogía' &&
    status.locationReference === 'Ciudad Universitaria Pampa del Arco, Ayacucho';
  const current = steps[index]!;
  const published = guide?.steps.steps.find(
    (step) => step.isPublished && step.stepNumber === index + 1,
  );
  const details = published && !legacy ? published : null;
  const Heading = embedded ? 'h3' : 'h2';
  const last = index === steps.length - 1;

  return (
    <section className="visit" aria-label="Guía de atención presencial">
      {!embedded && <h1>Ayuda presencial</h1>}
      <p>Cómo solicitar una cita y recibir atención el mismo día.</p>
      <div className="visit-info">
        <Image src="/inicio/map-pin.svg" alt="" width={30} height={30} />
        <div>
          <small>{!legacy && status ? status.locationReference : 'Ayacucho · Perú'}</small>
          <strong>
            {!legacy && status ? status.locationName : 'Residencia Universitaria de la UNSCH'}
          </strong>
        </div>
        {status && !legacy ? (
          <div>
            <small>Horario de atención</small>
            <strong>{status.attentionHours}</strong>
          </div>
        ) : (
          <>
            <div>
              <small>Mañana</small>
              <strong>7:00 a. m. – 1:00 p. m.</strong>
            </div>
            <div>
              <small>Tarde</small>
              <strong>2:00 p. m. – 6:30 p. m.</strong>
            </div>
          </>
        )}
      </div>
      {status && !legacy && status.announcementBanner && (
        <p className="visit-notice" role="status">
          {status.announcementBanner}
        </p>
      )}
      <nav className="visit-steps" aria-label="Pasos de atención">
        {steps.map((step, i) => (
          <button
            key={step.label}
            type="button"
            aria-current={i === index ? 'step' : undefined}
            onClick={() => setIndex(i)}
          >
            <span>{i + 1}</span>
            {step.label}
          </button>
        ))}
      </nav>
      <div className="visit-card">
        <div className="visit-scene">
          <Image
            src={current.image}
            alt={current.alt}
            fill
            sizes="(max-width: 760px) 100vw, 600px"
            priority
          />
        </div>
        <div className="visit-copy">
          <div aria-live="polite" aria-atomic="true">
            <small>
              Paso {index + 1} de {steps.length}
            </small>
            <Heading>{details?.title ?? current.title}</Heading>
            <p>{details?.summary ?? current.summary}</p>
            <p className="visit-hint">{details?.instructionsMd ?? current.instructionsMd}</p>
            {details?.locationHint && <p>{details.locationHint}</p>}
            {!!details?.requiredDocuments.length && (
              <p>Documentos: {details.requiredDocuments.join(', ')}</p>
            )}
          </div>
          <div className="visit-actions">
            <button type="button" disabled={!index} onClick={() => setIndex(index - 1)}>
              ← Anterior
            </button>
            <button
              type="button"
              className="home-primary"
              onClick={() => setIndex(last ? 0 : index + 1)}
            >
              {last ? 'Volver al inicio ↺' : 'Siguiente →'}
            </button>
          </div>
        </div>
      </div>
      <nav className="visit-strip" aria-label="Vista previa de los pasos">
        {steps.map((step, i) => (
          <button
            key={step.image}
            type="button"
            onClick={() => setIndex(i)}
            aria-current={i === index ? 'step' : undefined}
          >
            <Image src={step.image} alt="" width={108} height={72} />
            {step.label}
          </button>
        ))}
      </nav>
    </section>
  );
}
