import Image from 'next/image';
import { useState, type FormEvent } from 'react';
import type {
  CheckinTrendsResponse,
  CrisisContainmentProtocolDto,
  RecommendedToolCode,
  UpsertDailyCheckinRequest,
} from '@campusmente/contracts';
import { ApiClientError, type createHttpClient } from '../../lib/api/http-client';
import type { createStudentHomeApi } from '../../lib/api/student-home-api';
import { WellnessMap } from './wellness-map';

type Api = ReturnType<typeof createStudentHomeApi>;
type HistoryPage = Awaited<ReturnType<Api['screenings']>>;
type Point = CheckinTrendsResponse['series'][number];
type Screen = 'main' | 'entry' | 'chart' | 'calendar' | 'care' | 'history';
type Props = {
  api: Api;
  http: ReturnType<typeof createHttpClient>;
  name: string | undefined;
  trends: CheckinTrendsResponse | null;
  failed: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  screenings: HistoryPage | null;
  historyError: boolean;
  onGuide: () => void;
  onTool: (code: RecommendedToolCode) => void;
  navigate: (path: string) => void;
};

const indicators = [
  {
    key: 'moodScore',
    label: 'Ánimo',
    icon: 'animo',
    color: '#2a785b',
    levels: ['Muy bajo', 'Bajo', 'Regular', 'Bien', 'Muy bien'],
  },
  {
    key: 'sleepScore',
    label: 'Sueño',
    icon: 'sueno',
    color: '#547bc0',
    levels: ['Muy mal', 'Mal', 'Regular', 'Bien', 'Muy bien'],
  },
  {
    key: 'academicLoadScore',
    label: 'Carga académica',
    icon: 'cansancio',
    color: '#c36a30',
    levels: ['Muy baja', 'Baja', 'Media', 'Alta', 'Muy alta'],
  },
] as const;

function Art({ icon, size = 32 }: { icon: string; size?: number }) {
  return <Image src={'/evaluacion/' + icon + '.svg'} width={size} height={size} alt="" />;
}

function Orbit({ icon }: { icon: string }) {
  return (
    <div className="tr-orbit">
      <Art icon={icon} size={90} />
    </div>
  );
}

// Dates from the API are already Lima calendar dates. Keep arithmetic timezone-independent.
function dateOf(day: string) {
  return new Date(day + 'T00:00:00Z');
}
function format(
  day: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' },
) {
  const value = dateOf(day).toLocaleDateString('es-PE', { ...options, timeZone: 'UTC' });
  return value.charAt(0).toUpperCase() + value.slice(1);
}
function range(end: string, count: number) {
  const date = dateOf(end);
  date.setUTCDate(date.getUTCDate() - count);
  return Array.from({ length: count }, () => {
    date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().slice(0, 10);
  });
}

function Scores({ point }: { point: Point }) {
  return (
    <div className="tr-scores">
      {indicators.map((item) => (
        <div key={item.key}>
          <Art icon={item.icon} />
          <span>{item.label}</span>
          <b>{point[item.key]}/5</b>
        </div>
      ))}
    </div>
  );
}

function DailyEntry({
  today,
  onSave,
  saving,
}: {
  today: Point | undefined;
  onSave: (input: UpsertDailyCheckinRequest) => void;
  saving: boolean;
}) {
  const [values, setValues] = useState<Partial<UpsertDailyCheckinRequest>>(today ?? {});
  const [note, setNote] = useState('');
  const { moodScore, sleepScore, academicLoadScore } = values;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (moodScore && sleepScore && academicLoadScore && !saving) {
      onSave({
        moodScore,
        sleepScore,
        academicLoadScore,
        ...(note.trim() ? { shortNote: note.trim() } : {}),
      });
    }
  }
  return (
    <form className="tr-entry" onSubmit={submit}>
      {indicators.map((item) => {
        const score = values[item.key];
        return (
          <div className="tr-card tr-question" role="group" aria-label={item.label} key={item.key}>
            <Art icon={item.icon} size={54} />
            <div>
              <h3>{item.label}</h3>
              <small>{score ? item.levels[score - 1] : 'Elige un valor'}</small>
            </div>
            <div className="tr-options">
              {item.levels.map((label, index) => (
                <button
                  type="button"
                  key={label}
                  disabled={saving}
                  aria-pressed={score === index + 1}
                  onClick={() => setValues({ ...values, [item.key]: index + 1 })}
                >
                  <b>{index + 1}</b>
                  {label}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      <label className="tr-card tr-note">
        <span className="tr-row">
          <strong>Nota personal</strong>
          <small>Opcional · {note.length}/200</small>
        </span>
        <textarea
          maxLength={200}
          rows={2}
          disabled={saving}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="¿Hay algo de hoy que quieras recordar?"
        />
        <small>
          {today?.hasEncryptedNote
            ? 'Ya hay una nota cifrada. Deja este campo vacío para conservarla o escribe otra para reemplazarla.'
            : 'Tu nota se guarda cifrada y no podrás volver a leerla aquí.'}
        </small>
      </label>
      <div className="tr-row">
        <p>Solo se conserva un registro por día.</p>
        <button
          type="submit"
          className="home-primary"
          disabled={saving || !moodScore || !sleepScore || !academicLoadScore}
        >
          {saving ? 'Guardando…' : 'Guardar registro →'}
        </button>
      </div>
    </form>
  );
}

type Days = Map<string, Point>;
function Chart({
  days,
  points,
  selected,
  select,
}: {
  days: string[];
  points: Days;
  selected: string;
  select: (day: string) => void;
}) {
  const x = (i: number) => (i * 100) / (days.length - 1) + '%';
  const y = (score: number) => (5 - score) * 25 + '%';
  const monthly = days.length > 7;
  return (
    <>
      <div className="tr-legend">
        {indicators.map((item) => (
          <span key={item.key}>
            <i style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
      </div>
      {!days.some((day) => points.has(day)) ? (
        <p className="tr-empty">Cuando registres cómo te sientes, aquí verás tu evolución.</p>
      ) : (
        <div className="tr-plot">
          {[5, 4, 3, 2, 1].map((n) => (
            <span key={n} style={{ top: y(n) }}>
              {n}
            </span>
          ))}
          <svg width="100%" height="100%" aria-hidden="true">
            {indicators.map(({ key, color }) => (
              <g key={key} stroke={color} fill={color} strokeWidth="2">
                {days.map((day, i) => {
                  const point = points.get(day);
                  const prev = points.get(days[i - 1] ?? '');
                  if (!point) return null;
                  return (
                    <g key={day}>
                      {prev && (
                        <line x1={x(i - 1)} y1={y(prev[key])} x2={x(i)} y2={y(point[key])} />
                      )}
                      <circle
                        cx={x(i)}
                        cy={y(point[key])}
                        r={monthly ? 3 : 4.5}
                        stroke="white"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}
              </g>
            ))}
          </svg>
          {days.map((day, i) => {
            const point = points.get(day);
            return (
              <button
                key={day}
                type="button"
                style={{ left: x(i), width: 100 / (days.length - 1) + '%' }}
                disabled={!point}
                aria-pressed={day === selected}
                onClick={() => select(day)}
                aria-label={format(day) + (point ? '' : ', sin registro')}
              >
                {(!monthly || (i % 5 === 0 && i < 25) || i === 29) && (
                  <span>
                    {!monthly && <em>{format(day, { weekday: 'short' })} </em>}
                    {Number(day.slice(-2))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function Calendar({
  days,
  points,
  selected,
  select,
}: {
  days: string[];
  points: Days;
  selected: string;
  select: (day: string) => void;
}) {
  const months = [...new Set(days.map((day) => day.slice(0, 7)))];
  const [month, setMonth] = useState((selected || days[days.length - 1]!).slice(0, 7));
  const first = month + '-01';
  const end = dateOf(first);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const count = days.filter((d) => d.startsWith(month) && points.has(d)).length;
  return (
    <div className="tr-card">
      <div className="tr-row">
        <h2>{format(first, { month: 'long', year: 'numeric' })}</h2>
        <span>
          {count} {count === 1 ? 'registro' : 'registros'}
        </span>
      </div>
      {months.length > 1 && (
        <div className="tr-months">
          {months.map((m) => (
            <button
              key={m}
              aria-pressed={month === m}
              onClick={() => {
                setMonth(m);
                select(days.filter((d) => d.startsWith(m) && points.has(d)).pop() ?? m + '-01');
              }}
            >
              {format(m + '-01', { month: 'short' })}
            </button>
          ))}
        </div>
      )}
      <div className="tr-grid">
        {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
          <span key={d}>{d}</span>
        ))}
        {range(end.toISOString().slice(0, 10), end.getUTCDate()).map((day, i) => {
          const p = points.get(day);
          return (
            <button
              key={day}
              style={i === 0 ? { gridColumnStart: ((dateOf(first).getUTCDay() + 6) % 7) + 1 } : {}}
              disabled={!p}
              data-score={p?.moodScore}
              aria-pressed={selected === day}
              aria-label={format(day) + (p ? ', ánimo ' + p.moodScore : '')}
              onClick={() => select(day)}
            >
              {p && <Art icon="animo" />}
              {i + 1}
              {p && <small>{p.moodScore}/5</small>}
            </button>
          );
        })}
      </div>
      <p>Ánimo de 1 a 5 · Solo se muestran registros de los últimos 30 días.</p>
    </div>
  );
}

export function Tracking({
  api,
  http,
  name,
  trends,
  loading,
  failed,
  refresh,
  screenings,
  historyError,
  onGuide,
  onTool,
  navigate,
}: Props) {
  const [screen, setScreen] = useState<Screen>('main');
  const [period, setPeriod] = useState(7);
  const [selected, select] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [crisis, setCrisis] = useState<CrisisContainmentProtocolDto | null>(null);
  const [page, setPage] = useState<HistoryPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [pageError, setPageError] = useState(false);
  const [report, setReport] = useState('');
  const history = page ?? screenings;

  function go(next: Screen) {
    setScreen(next);
    setMessage('');
    window.scrollTo(0, 0);
  }
  async function loadPage(number: number) {
    setBusy(true);
    setPageError(false);
    try {
      setPage(await api.screenings(number));
    } catch {
      setPageError(true);
    } finally {
      setBusy(false);
    }
  }
  async function save(input: UpsertDailyCheckinRequest) {
    setSaving(true);
    setMessage('');
    try {
      const result = await api.saveCheckin(input);
      setCrisis(result.crisisDetected ? result.crisisProtocol : null);
      select(result.checkinDate);
      go('main');
      setMessage('Tu registro de hoy se guardó.');
      await refresh();
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) navigate('/login');
      else setMessage('No pudimos guardar tu registro. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  if (report)
    return (
      <WellnessMap
        key={report}
        initial={report}
        http={http}
        onHistory={() => {
          setReport('');
          go('history');
        }}
        onGuide={onGuide}
        onTool={onTool}
      />
    );

  const back = (
    <button className="tr-link" disabled={saving} onClick={() => go('main')}>
      ←　Mi seguimiento
    </button>
  );
  if (screen === 'history')
    return (
      <section className="tracking">
        {back}
        <h1>Historial de bienestar</h1>
        <p>Vuelve a consultar los resultados de tus evaluaciones.</p>
        {(pageError || (!history && historyError)) && (
          <p role="alert">
            No pudimos cargar tus evaluaciones.
            <button
              className="tr-link"
              disabled={busy}
              onClick={() => loadPage(history?.page ?? 1)}
            >
              Reintentar
            </button>
          </p>
        )}
        {!history && !historyError && <p role="status">Cargando evaluaciones…</p>}
        {history?.items.length === 0 && (
          <div className="tr-card">
            <p>Todavía no tienes evaluaciones.</p>
            <button className="tr-link" onClick={() => navigate('/evaluacion')}>
              Empezar evaluación →
            </button>
          </div>
        )}
        {history?.items.map((item) => (
          <button
            className="tr-card tr-record"
            key={item.screeningId}
            onClick={() => {
              setReport(item.screeningId);
              window.scrollTo(0, 0);
            }}
          >
            <Art icon="ansiedad" size={46} />
            <div>
              <h2>
                {new Date(item.completedAt).toLocaleString('es-PE', {
                  dateStyle: 'long',
                  timeStyle: 'short',
                  timeZone: 'America/Lima',
                })}
              </h2>
              <p>Evaluación completa</p>
            </div>
            <strong>Ver mapa de bienestar →</strong>
          </button>
        ))}
        {history && history.totalPages > 1 && (
          <div className="tr-row">
            <button
              className="tr-link"
              disabled={busy || history.page <= 1}
              onClick={() => loadPage(history.page - 1)}
            >
              ← Anterior
            </button>
            {history.page} de {history.totalPages}
            <button
              className="tr-link"
              disabled={busy || history.page >= history.totalPages}
              onClick={() => loadPage(history.page + 1)}
            >
              Siguiente →
            </button>
          </div>
        )}
        <button className="tr-link" onClick={() => go('calendar')}>
          Abrir calendario →
        </button>
      </section>
    );

  const status = (
    <>
      {crisis && (
        <div role="alert" className="home-crisis">
          <strong>Busca apoyo ahora</strong>
          {crisis.safetySteps.map((step) => (
            <p key={step}>{step}</p>
          ))}
          {crisis.emergencyContacts.map((c) => (
            <p key={c.id}>
              {c.label}: {c.phone || c.description}
            </p>
          ))}
          <button className="tr-link" onClick={onGuide}>
            Ver ayuda presencial →
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="home-modal-notice">
          {message}
        </p>
      )}
    </>
  );
  if (!trends || failed)
    return (
      <section className="tracking">
        <h1>Mi seguimiento</h1>
        {status}
        {failed ? (
          <p role="alert">
            No pudimos cargar tus registros.{' '}
            <button className="tr-link" disabled={loading} onClick={refresh}>
              Reintentar
            </button>
          </p>
        ) : (
          <p role="status">Cargando tus registros…</p>
        )}
        <button className="tr-link" onClick={() => go('history')}>
          Ver mi historial →
        </button>
      </section>
    );

  const { todayLima, deteriorationAlert: alert } = trends;
  const points = new Map(trends.series.map((point) => [point.checkinDate, point]));
  const today = points.get(todayLima);
  const days = range(todayLima, screen === 'calendar' ? 30 : screen === 'chart' ? period : 7);
  const current =
    (screen === 'calendar' || days.includes(selected)) && selected
      ? selected
      : (days.filter((day) => points.has(day)).pop() ?? '');
  const point = points.get(current);
  const date = format(todayLima, { dateStyle: 'full' });
  const sleep = alert.affectedDimensions.includes('SLEEP');
  const icon = alert.triggered && !sleep ? 'animo' : 'sueno';
  const advice = alert.triggered
    ? alert.recommendation || 'Puedes buscar apoyo si lo necesitas.'
    : 'Si necesitas una pausa, puedes probar un ejercicio de respiración o consultar la guía de ayuda.';
  const historyButton = (
    <button className="tr-outline" onClick={() => go('history')}>
      Ver mi historial　→
    </button>
  );

  return (
    <section className="tracking">
      {screen !== 'main' && back}
      {status}
      {screen === 'main' && (
        <>
          <div className="tr-row tr-heading">
            <div>
              <h1>Mi seguimiento</h1>
              <p>{date}</p>
            </div>
            {historyButton}
          </div>
          <div className="tr-card tr-today">
            <div>
              <strong className="tr-tag">Tu registro de hoy</strong>
              <h2>¿Cómo estás{name ? ', ' + name : ''}?</h2>
              {today ? (
                <Scores point={today} />
              ) : (
                <p>Registra tu ánimo, tu descanso y tu carga académica.</p>
              )}
            </div>
            <Orbit icon="animo" />
            <button
              className="home-primary"
              disabled={saving || loading}
              onClick={() => go('entry')}
            >
              {today ? 'Editar registro' : 'Registrar mi día'}　→
            </button>
          </div>
          <div className="tr-split">
            <div className="tr-card">
              <div className="tr-row">
                <h2>Tu evolución</h2>
                <button
                  className="tr-link"
                  onClick={() => {
                    setPeriod(7);
                    go('chart');
                  }}
                >
                  Ver detalle →
                </button>
              </div>
              <Chart
                days={days}
                points={points}
                selected=""
                select={(day) => {
                  select(day);
                  setPeriod(7);
                  go('chart');
                }}
              />
            </div>
            <div className="tr-card tr-care">
              <Orbit icon={icon} />
              <strong className="tr-tag">Para ti</strong>
              <h2>
                Un momento
                <br />
                para cuidarte
              </h2>
              <p>{advice}</p>
              <button className="tr-link" onClick={() => go('care')}>
                Ver opciones　→
              </button>
            </div>
          </div>
          <div className="tr-pair">
            <button className="tr-card tr-record tr-peach" onClick={() => go('calendar')}>
              <Art icon="animo" size={50} />
              <div>
                <h2>Calendario emocional</h2>
                <p>Consulta cómo te sentiste cada día.</p>
              </div>
              <strong>→</strong>
            </button>
            <button className="tr-card tr-record tr-lilac" onClick={() => go('history')}>
              <Art icon="ansiedad" size={50} />
              <div>
                <h2>Historial de bienestar</h2>
                <p>Vuelve a tus evaluaciones anteriores.</p>
              </div>
              <strong>→</strong>
            </button>
          </div>
        </>
      )}
      {screen === 'entry' && (
        <>
          <div>
            <h1>¿Cómo te sientes hoy?</h1>
            <p>{date} · Puedes actualizar tu registro de hoy.</p>
          </div>
          <DailyEntry today={today} saving={saving} onSave={save} />
        </>
      )}
      {screen === 'care' && (
        <>
          <div className="tr-card tr-care tr-detail">
            <Orbit icon={icon} />
            <strong className="tr-tag">
              {alert.triggered ? 'Tus últimos registros' : 'Para ti'}
            </strong>
            <h1>Un momento para cuidarte</h1>
            {alert.triggered && (
              <p>
                Has registrado valores bajos de{' '}
                {alert.affectedDimensions
                  .map((d) => (d === 'SLEEP' ? 'sueño' : 'ánimo'))
                  .join(' o ')}{' '}
                durante {alert.consecutiveCriticalDays} días seguidos.
              </p>
            )}
            <p>{advice}</p>
            <button className="tr-link" onClick={() => go('chart')}>
              Revisar mis registros →
            </button>
          </div>
          <div className="tr-pair">
            <button className="tr-card tr-green" onClick={() => navigate('/calma')}>
              <Art icon="ansiedad" />
              <h2>Respira un momento</h2>
              <p>Prueba un ejercicio de respiración guiada.</p>
              <strong>Abrir Centro de calma →</strong>
            </button>
            <button className="tr-card tr-peach" onClick={onGuide}>
              <Art icon="seguridad" />
              <h2>Habla con alguien</h2>
              <p>Consulta la guía de atención presencial.</p>
              <strong>Ver ayuda presencial →</strong>
            </button>
          </div>
          <p>Estas sugerencias no sustituyen una valoración profesional.</p>
        </>
      )}
      {(screen === 'chart' || screen === 'calendar') && (
        <>
          {screen === 'chart' ? (
            <>
              <div className="tr-row">
                <div>
                  <h1>Tu evolución</h1>
                  <p>
                    {format(days[0]!)} al {format(todayLima, { dateStyle: 'long' })}
                  </p>
                </div>
                <div className="tr-months">
                  {[7, 30].map((n) => (
                    <button key={n} aria-pressed={period === n} onClick={() => setPeriod(n)}>
                      {n} días
                    </button>
                  ))}
                </div>
              </div>
              <div className="tr-card tr-large">
                <Chart days={days} points={points} selected={current} select={select} />
                <p>
                  Selecciona un día para consultar tus valores de ánimo, sueño y carga académica.
                </p>
              </div>
            </>
          ) : (
            <>
              <div>
                <h1>Calendario emocional</h1>
                <p>Elige un día con registro para consultar cómo te sentiste.</p>
              </div>
              <Calendar days={days} points={points} selected={current} select={select} />
            </>
          )}
          {point && (
            <div className="tr-card tr-summary" aria-live="polite">
              <div>
                <strong className="tr-tag">Día seleccionado</strong>
                <h2>{format(point.checkinDate)}</h2>
              </div>
              <Scores point={point} />
            </div>
          )}
          {screen === 'chart' ? (
            <>
              <p>
                Escala de 1 a 5. Un valor alto indica mejor ánimo, mejor descanso o mayor carga
                académica, según el indicador.
              </p>
              <button className="tr-link" onClick={() => go('calendar')}>
                Ver calendario emocional →
              </button>
            </>
          ) : (
            <button
              className="tr-link"
              onClick={() => {
                setPeriod(30);
                go('chart');
              }}
            >
              Ver evolución →
            </button>
          )}
        </>
      )}
    </section>
  );
}
