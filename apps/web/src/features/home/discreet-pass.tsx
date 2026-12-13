import Image from 'next/image';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useMemo, useState } from 'react';
import type {
  ActiveContextPassMetadata,
  IssueContextPassResponse,
  ListScreeningsResponse,
} from '@campusmente/contracts';
import type { createHttpClient } from '../../lib/api/http-client';
import type { createStudentHomeApi } from '../../lib/api/student-home-api';
import { createPassApi } from '../../lib/api/pass-api';
import { StudentModal } from './student-modal';

type Props = {
  http: ReturnType<typeof createHttpClient>;
  api: ReturnType<typeof createStudentHomeApi>;
  initial: string;
};
const date = (value: string) =>
  new Date(value).toLocaleString('es-PE', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  });
const shared = [
  ['user', 'Tu perfil', 'Alias, facultad, escuela profesional y ciclo académico.'],
  [
    'clipboard',
    'Resultados de la evaluación',
    'Fecha, estado, resultados por dimensión, nivel de riesgo y alertas de crisis.',
  ],
  ['leaf', 'Factores seleccionados', 'Las situaciones que marcaste al responder la evaluación.'],
  [
    'chart',
    'Seguimiento de los últimos 7 días',
    'Cantidad de registros, racha, promedios de ánimo, sueño y carga académica y alertas de deterioro.',
  ],
  ['pass', 'Resumen para Psicología', 'El informe de apoyo generado por IA, si está disponible.'],
] as const;

function Item({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="pd-item">
      <Image src={'/inicio/' + icon + '.svg'} alt="" width={44} height={44} />
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
    </div>
  );
}

export function DiscreetPass({ http, api, initial }: Props) {
  const client = useMemo(() => createPassApi(http), [http]);
  const [screen, setScreen] = useState<'select' | 'review' | 'ticket' | 'status'>('select');
  const [history, setHistory] = useState<ListScreeningsResponse | null>(null);
  const [selected, select] = useState('');
  const [pass, setPass] = useState<ActiveContextPassMetadata | null>(null);
  const [issued, setIssued] = useState<IssueContextPassResponse | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const chosen = history?.items.find((item) => item.screeningId === selected);
  const active = pass?.status === 'ACTIVE';

  useEffect(() => {
    let live = true;
    async function load() {
      const [latest, first] = await Promise.all([client.latest(), api.screenings()]);
      let page = first;
      if (initial && /^[a-f0-9-]{36}$/i.test(initial)) {
        while (
          live &&
          page.page < page.totalPages &&
          !page.items.some((s) => s.screeningId === initial)
        ) {
          page = await api.screenings(page.page + 1);
        }
      }
      if (!live) return;
      const match = page.items.find((s) => s.screeningId === initial);
      setHistory(match ? page : first);
      select(match?.screeningId ?? first.items[0]?.screeningId ?? '');
      setPass(latest);
      setScreen(latest && !match ? 'status' : 'select');
      if (initial && !match) setError('No encontramos esa evaluación. Elige una de la lista.');
    }
    void load().catch(() => {
      if (live) setError('No pudimos consultar tus pases y evaluaciones.');
    });
    return () => {
      live = false;
    };
  }, [api, client, initial, reload]);

  useEffect(() => {
    if (!pass || pass.status !== 'ACTIVE' || busy) return;
    let live = true;
    let pending = false;
    const expire = window.setTimeout(
      () => {
        if (!live) return;
        setIssued(null);
        setConfirm(false);
        setPass({ ...pass, status: 'EXPIRED' });
        setScreen('status');
      },
      Math.max(0, Date.parse(pass.expiresAt) - Date.now()),
    );
    async function refresh() {
      if (pending || document.hidden || !pass) return;
      pending = true;
      try {
        const latest = await client.latest();
        if (!live || (latest?.passId === pass.passId && latest.status === 'ACTIVE')) return;
        setIssued(null);
        setConfirm(false);
        setPass(latest?.passId === pass.passId || latest?.status === 'ACTIVE' ? latest : null);
        setScreen('status');
      } catch {
        if (live) {
          setIssued(null);
          setConfirm(false);
          setScreen('status');
          setError('No pudimos verificar la vigencia. Por privacidad ocultamos el código.');
        }
      } finally {
        pending = false;
      }
    }
    const timer = window.setInterval(refresh, 20000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      live = false;
      window.clearTimeout(expire);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [client, pass, busy]);

  function go(next: typeof screen) {
    setError('');
    setScreen(next);
    window.scrollTo(0, 0);
  }
  async function changePage(page: number) {
    setBusy(true);
    setError('');
    try {
      const list = await api.screenings(page);
      setHistory(list);
      select(list.items[0]?.screeningId ?? '');
    } catch {
      setError('No se pudo cargar esa página.');
    } finally {
      setBusy(false);
    }
  }
  async function issue() {
    if (!chosen || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await client.issue(chosen.screeningId);
      const { passId, screeningId, status, shortCodeHint, createdAt, expiresAt } = result;
      setPass({
        passId,
        screeningId,
        status,
        shortCodeHint,
        createdAt,
        expiresAt,
        attendedAt: null,
      });
      setIssued(result);
      go('ticket');
    } catch {
      setError('No pudimos confirmar la emisión. Revisa tus pases antes de intentarlo otra vez.');
    } finally {
      setBusy(false);
    }
  }
  async function revoke() {
    if (!pass || busy) return;
    setBusy(true);
    try {
      await client.revoke(pass.passId);
      setPass({ ...pass, status: 'REVOKED' });
      setIssued(null);
      setConfirm(false);
      go('status');
    } catch {
      setError('No pudimos confirmar la revocación. Comprueba el estado del pase.');
    } finally {
      setBusy(false);
    }
  }

  const status = pass?.status;
  const heading = active
    ? 'Pase activo'
    : status === 'ATTENDED'
      ? 'Atención registrada'
      : status === 'REVOKED'
        ? 'Pase revocado'
        : status === 'EXPIRED'
          ? 'Pase vencido'
          : 'Pase inactivo';
  const revokeButton = (
    <button
      className="pd-danger"
      onClick={() => {
        setError('');
        setConfirm(true);
      }}
    >
      Revocar pase
    </button>
  );
  return (
    <section className="pd">
      <h1>
        {screen === 'select'
          ? 'Mi Pase Discreto'
          : screen === 'review'
            ? 'Antes de compartir'
            : screen === 'ticket'
              ? 'Tu pase está listo'
              : heading}
      </h1>
      {error && !confirm && (
        <p role="alert">
          {error}{' '}
          <button
            onClick={() => {
              setError('');
              setHistory(null);
              setPass(null);
              setIssued(null);
              setReload((n) => n + 1);
            }}
          >
            Actualizar
          </button>
        </p>
      )}
      {!history ? (
        !error && <p role="status">Consultando tus evaluaciones…</p>
      ) : screen === 'select' ? (
        <>
          <p>Comparte una evaluación con el profesional de Psicología durante tu consulta.</p>
          <div className="pd-hero">
            <div>
              <small>Atención presencial · UNSCH</small>
              <h2>No tienes que empezar desde cero.</h2>
              <p>
                Si te cuesta explicar cómo te sientes, puedes mostrar un resumen de tu evaluación.
                Tú decides si quieres hacerlo.
              </p>
              <a href="/ayuda">Conocer la atención presencial →</a>
            </div>
            <Image
              src="/ayuda/04-psicologia.png"
              alt="Estudiante conversando con una psicóloga"
              width={460}
              height={302}
            />
          </div>
          <div className="pd-grid">
            <div className="pd-card">
              <h2>Elige una evaluación</h2>
              {!history.items.length ? (
                <>
                  <p>Aún no tienes evaluaciones.</p>
                  <a href="/evaluacion">Empezar evaluación →</a>
                </>
              ) : (
                <>
                  {history.items.map((item, i) => (
                    <label key={item.screeningId}>
                      <input
                        type="radio"
                        name="screening"
                        checked={item.screeningId === selected}
                        disabled={busy}
                        onChange={() => select(item.screeningId)}
                      />
                      {date(item.completedAt)}
                      {i === 0 && history.page === 1 && <span>Más reciente</span>}
                    </label>
                  ))}
                  {history.totalPages > 1 && (
                    <div className="pd-nav">
                      <button
                        disabled={busy || history.page <= 1}
                        onClick={() => changePage(history.page - 1)}
                      >
                        ← Anterior
                      </button>
                      {history.page} de {history.totalPages}
                      <button
                        disabled={busy || history.page >= history.totalPages}
                        onClick={() => changePage(history.page + 1)}
                      >
                        Siguiente →
                      </button>
                    </div>
                  )}
                  <button
                    className="home-primary"
                    disabled={!chosen || busy}
                    onClick={() => go('review')}
                  >
                    Revisar antes de generar →
                  </button>
                </>
              )}
            </div>
            <div className="pd-card pd-blue">
              <Image src="/evaluacion/seguridad.svg" alt="" width={65} height={65} />
              <h2>Tú tienes el control</h2>
              <p>
                El pase dura hasta 7 días. Puedes revocarlo antes de que se registre la atención.
              </p>
              <p>No necesitas un pase para solicitar tu cita ni para recibir atención.</p>
              {active && <button onClick={() => go('status')}>Ver pase activo →</button>}
            </div>
          </div>
        </>
      ) : screen === 'review' && chosen ? (
        <>
          <p>
            Evaluación del {date(chosen.completedAt)} · Revisa qué podrá consultar el psicólogo.
          </p>
          <div className="pd-grid">
            <div className="pd-card">
              <h2>¿Qué incluye el pase?</h2>
              {shared.map(([icon, title, text]) => (
                <Item key={icon} {...{ icon, title, text }} />
              ))}
            </div>
            <div className="pd-card pd-sage">
              <Image src="/evaluacion/ansiedad.svg" width={64} height={64} alt="" />
              <h2>Compártelo solo en consulta</h2>
              <p>
                El QR y el código completo se muestran al generar el pase. Si cierras esta pantalla,
                tendrás que crear otro para volver a mostrarlos.
              </p>
              <p>
                El resumen refleja los datos disponibles al generar el pase. Si tienes un pase
                activo, el nuevo lo reemplazará.
              </p>
              <button className="home-primary" disabled={busy} onClick={issue}>
                {busy ? 'Generando…' : active ? 'Reemplazar mi pase →' : 'Generar mi pase →'}
              </button>
              <button disabled={busy} onClick={() => go('select')}>
                Volver a la selección
              </button>
            </div>
          </div>
        </>
      ) : screen === 'ticket' && issued && active ? (
        <>
          <p>Muestra el QR o dicta el código al psicólogo que te atiende.</p>
          <div className="pd-grid pd-live">
            <div className="pd-ticket">
              <div className="pd-nav">
                <strong>MenteClara</strong>
                <span>● Activo</span>
              </div>
              <small>Pase Discreto</small>
              <QRCodeSVG
                value={issued.qrToken}
                size={270}
                marginSize={4}
                level="M"
                fgColor="#14392e"
                title="QR privado del pase"
              />
              <b>{issued.shortCode}</b>
              <p>Código de acceso</p>
              <div className="pd-expiry">
                Válido hasta el {date(issued.expiresAt)}
                <p>Hora de Lima</p>
              </div>
            </div>
            <div>
              <div className="pd-card">
                <h2>Durante tu consulta</h2>
                {chosen && (
                  <Item
                    icon="clipboard"
                    title="Evaluación seleccionada"
                    text={date(chosen.completedAt)}
                  />
                )}
                <Item
                  icon="pass"
                  title="Mantén el código en privado"
                  text="El psicólogo debe iniciar sesión en MenteClara para consultar el resumen."
                />
                <Item
                  icon="chart"
                  title="Fin del acceso"
                  text="El pase deja de funcionar al registrar la atención, al vencer o si lo revocas."
                />
              </div>
              <div className="pd-card pd-peach">
                <p>
                  Si sales, no podrás recuperar este código. Podrás generar otro si lo necesitas.
                </p>
                <button
                  className="home-primary"
                  onClick={() => {
                    setIssued(null);
                    go('status');
                  }}
                >
                  Ocultar y salir
                </button>
                {revokeButton}
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="pd-card pd-state">
          <Image src="/evaluacion/seguridad.svg" width={78} height={78} alt="" />
          <h2>{active ? 'Tu código está oculto' : 'El acceso terminó'}</h2>
          {active && pass ? (
            <>
              <p>
                Código {pass.shortCodeHint}… · Vence el {date(pass.expiresAt)}.
              </p>
              <p>
                Para mostrar el código otra vez, genera un pase nuevo. El anterior quedará
                invalidado.
              </p>
            </>
          ) : (
            <p>Este pase ya no permite consultar tu resumen.</p>
          )}
          <button className="home-primary" onClick={() => go('select')}>
            Generar otro pase →
          </button>
          {active ? revokeButton : <a href="/seguimiento">Ir a Mi seguimiento →</a>}
        </div>
      )}
      {confirm && (
        <StudentModal
          title="¿Revocar este pase?"
          onClose={() => {
            if (!busy) setConfirm(false);
          }}
        >
          <p>
            El código dejará de funcionar de inmediato. Para volver a compartir tu evaluación
            tendrás que generar otro pase.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="pd-nav">
            <button disabled={busy} onClick={() => setConfirm(false)}>
              Cancelar
            </button>
            <button disabled={busy} className="home-primary" onClick={revoke}>
              {busy ? 'Revocando…' : 'Revocar pase'}
            </button>
          </div>
        </StudentModal>
      )}
    </section>
  );
}
