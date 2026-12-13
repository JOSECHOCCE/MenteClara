'use client';

import { useEffect, useRef, useState } from 'react';
import type { AuthenticatedUser, ResolveContextPassResponse } from '@campusmente/contracts';
import { ProfessionalAccount, initials } from './account';
import { createAuthApi, resolvePostLoginDestination } from '../../lib/api/auth-api';
import { createStudentHomeApi } from '../../lib/api/student-home-api';
import { ApiClientError, createHttpClient } from '../../lib/api/http-client';
import { Camera } from './camera';
import { createPassDesk, hasAlert } from './pass-desk';
import { Report } from './report';
import './desk.css';

type View = 'code' | 'scan' | 'summary' | 'guide' | 'done' | 'account';

export default function PsychologistPage() {
  const [http] = useState(() => createHttpClient());
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [view, setView] = useState<View>('code');
  const [pass, setPass] = useState<ResolveContextPassResponse | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [menu, setMenu] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const alert = pass && hasAlert(pass.snapshot);
  const desk = createPassDesk(http);

  useEffect(() => {
    let active = true;
    createStudentHomeApi(http)
      .me()
      .then((user) => {
        if (!active) return;
        if (user.role === 'PSYCHOLOGIST') setUser(user);
        else location.replace(resolvePostLoginDestination(user));
      })
      .catch(() => {
        if (active) location.replace('/login');
      });
    function hide() {
      active = false;
      setUser(null);
      setPass(null);
      setCode('');
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) location.reload();
    }
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', restore);
    return () => {
      active = false;
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', restore);
    };
  }, [http]);

  function go(next: View) {
    setMenu(false);
    setError('');
    setCode('');
    if (next !== 'summary' && next !== 'guide') setPass(null);
    setView(next);
    window.scrollTo(0, 0);
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      const status = e instanceof ApiClientError ? e.status : 0;
      if (status === 401 || status === 403) {
        go('code');
        location.replace('/login');
        return;
      }
      if (!pass) go('code');
      setError(
        status === 429
          ? 'Demasiados intentos. Espera un minuto.'
          : status === 410
            ? 'El pase venció. Solicita uno nuevo.'
            : status === 404 || status === 409
              ? 'Pase no disponible. Verifica el código o solicita un pase nuevo.'
              : 'No se pudo completar la operación. Inténtalo de nuevo.',
      );
    } finally {
      setBusy(false);
    }
  }

  function consult(token?: string) {
    if (token !== undefined && !/^[a-zA-Z0-9_-]{20,128}$/.test(token)) {
      go('code');
      setError('QR no válido. Usa el código del pase.');
      return;
    }
    void run(async () => {
      const result = await desk.open(token ? { qrToken: token } : { shortCode: code });
      setPass(result);
      go('summary');
    });
  }

  function finish() {
    setMenu(false);
    setError('');
    modal.current?.showModal();
  }

  if (!user)
    return (
      <p className="p-8" role="status">
        Verificando sesión…
      </p>
    );
  return (
    <div
      className="psy"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setMenu(false);
      }}
    >
      {menu && <button className="veil" aria-label="Cerrar menú" onClick={() => setMenu(false)} />}
      <aside className={menu ? 'open' : ''}>
        <header>
          <strong>MenteClara</strong>
          <small>Psicología / UNSCH</small>
          <button className="mobile close" aria-label="Cerrar menú" onClick={() => setMenu(false)}>
            ×
          </button>
        </header>
        <nav>
          <small>Atención</small>
          <button disabled={busy} aria-current={view === 'code'} onClick={() => go('code')}>
            <img
              alt=""
              src={pass ? '/psychology/92f843bd529dbf3f.svg' : '/psychology/7e96a1992c87dc41.svg'}
            />
            Consultar pase
          </button>
          <button disabled={busy} aria-current={view === 'scan'} onClick={() => go('scan')}>
            <img alt="" src={'/psychology/2a32d69254ea852f.svg'} />
            Escanear QR
          </button>
          {pass && (
            <>
              <small>Consulta actual</small>
              <button
                disabled={busy}
                aria-current={view === 'summary'}
                onClick={() => go('summary')}
              >
                <img
                  alt=""
                  src={
                    view === 'summary'
                      ? '/psychology/98dda013cae7020b.svg'
                      : '/psychology/95db01f375d18f23.svg'
                  }
                />
                Resumen
              </button>
              {!alert && (
                <button disabled={busy} aria-current={view === 'guide'} onClick={() => go('guide')}>
                  <img
                    alt=""
                    src={
                      view === 'guide'
                        ? '/psychology/2b5c8a5ab1756d54.svg'
                        : '/psychology/19b10f3c7ede1e04.svg'
                    }
                  />
                  Guía de entrevista
                </button>
              )}
              <button disabled={busy} onClick={finish}>
                <img alt="" src={'/psychology/2cbaa5a28561fcd6.svg'} />
                Finalizar atención
              </button>
            </>
          )}
        </nav>
        <footer>
          <div>
            <b>
              <img alt="" src={'/psychology/91e9d6f1a8755bcf.svg'} />
              Sesión privada
            </b>
            Cierra la vista al terminar cada consulta.
          </div>
          <button
            className="accountLink"
            disabled={busy}
            aria-current={view === 'account'}
            onClick={() => go('account')}
          >
            <span>{initials(user.displayAlias)}</span>
            <div>
              Mi cuenta<em>{user.displayAlias || user.email}</em>
            </div>
          </button>
          <button
            disabled={busy}
            onClick={() => {
              go('code');
              void run(async () => {
                await createAuthApi(http).logout();
                location.replace('/login');
              });
            }}
          >
            <img alt="" src={'/psychology/ae9b1067083fc1c0.svg'} />
            Cerrar sesión
          </button>
        </footer>
      </aside>
      <main>
        <header className="line">
          <button
            className="mobile"
            aria-label="Abrir menú"
            aria-expanded={menu}
            onClick={() => setMenu(true)}
          >
            ☰
          </button>
          <strong className="mobile">MenteClara</strong>
          <small>Psicología　 /　 {view === 'account' ? 'Mi cuenta' : 'Atención presencial'}</small>
          <span>
            <img src={'/psychology/a58e559484609ac6.svg'} alt="" />
            Sesión privada
          </span>
          <img className="mobile" src={'/psychology/211f20d1e5fbd148.svg'} alt="Sesión privada" />
        </header>
        {view === 'account' ? (
          <ProfessionalAccount
            http={http}
            user={user}
            setBusy={setBusy}
            busy={busy}
            onSave={(name) => setUser({ ...user, displayAlias: name })}
          />
        ) : pass ? (
          <>
            <div className="line">
              <button onClick={() => go('code')}>←　Cerrar vista</button>
              <small>
                Evaluación　/　
                {new Date(pass.snapshot.completedAt).toLocaleDateString('es-PE', {
                  dateStyle: 'medium',
                  timeZone: 'America/Lima',
                })}
              </small>
            </div>
            <div className="line identity">
              <div>
                <h1>{pass.snapshot.studentAlias}</h1>
                {[
                  pass.snapshot.schoolName,
                  pass.snapshot.facultyName,
                  pass.snapshot.academicCycle && 'Ciclo ' + pass.snapshot.academicCycle,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              <button className="primary" onClick={finish}>
                Finalizar atención →
              </button>
            </div>
            {!alert && (
              <div className="tabs">
                <button aria-current={view === 'summary'} onClick={() => go('summary')}>
                  Resumen
                </button>
                <button aria-current={view === 'guide'} onClick={() => go('guide')}>
                  Guía de entrevista
                </button>
              </div>
            )}
            <Report data={pass.snapshot} guide={view === 'guide'} prepare={() => go('guide')} />
            <button className="primary mobile" onClick={finish}>
              Finalizar atención →
            </button>
            <dialog
              ref={modal}
              onCancel={(e) => {
                if (busy) e.preventDefault();
              }}
              onClose={() => setError('')}
            >
              <h2>¿Finalizar atención?</h2>
              <p>Se marcará el pase como atendido y se cerrará la vista del estudiante.</p>
              {alert && (
                <p className="warning">
                  Hay una alerta de seguridad registrada. Revisa el protocolo institucional antes de
                  finalizar.
                </p>
              )}
              {error && <p role="alert">{error}</p>}
              <div className="line">
                <button disabled={busy} onClick={() => modal.current?.close()}>
                  Volver
                </button>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await desk.finish(pass.passId);
                      go('done');
                    })
                  }
                >
                  {busy ? 'Guardando…' : 'Confirmar atención'}
                </button>
              </div>
            </dialog>
          </>
        ) : view === 'done' ? (
          <section className="card center">
            <h1>Atención finalizada</h1>
            <p>El pase se marcó como atendido.</p>
            <button className="primary" onClick={() => go('code')}>
              Consultar otro pase →
            </button>
          </section>
        ) : (
          <>
            <small className="mobile">Psicología　 /　 UNSCH</small>
            <h1>{view === 'scan' ? 'Escanear QR' : 'Consultar un Pase Discreto'}</h1>
            <p>Pide al estudiante el código de su pase o escanea el QR con su permiso.</p>
            <div className={'pair entry ' + view}>
              <section className="mint center">
                {view === 'scan' ? (
                  <>
                    {!menu && !busy && <Camera onRead={consult} />}
                    <button onClick={() => go('code')} disabled={busy}>
                      Volver al código
                    </button>
                  </>
                ) : (
                  <>
                    <div className="qr">
                      <img src={'/psychology/30367c4c1e73862a.svg'} alt="" />
                      <img src={'/psychology/abfc74123c208e47.svg'} alt="" />
                    </div>
                    <h2>Escanear el QR</h2>
                    <p>Usa la cámara del equipo con permiso del estudiante.</p>
                    <button className="primary" disabled={busy} onClick={() => go('scan')}>
                      Activar cámara
                    </button>
                  </>
                )}
              </section>
              <form
                className="card"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (code.length === 6) consult();
                }}
              >
                <h2>Ingresar código</h2>
                <label className="digits">
                  <input
                    aria-label="Código del pase"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={code}
                    disabled={busy}
                    onChange={(e) => {
                      setError('');
                      setCode(
                        e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, '')
                          .slice(0, 6),
                      );
                    }}
                  />
                  {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} aria-hidden>
                      {code[i]}
                    </span>
                  ))}
                </label>
                <p>Seis caracteres, en mayúsculas o minúsculas.</p>
                {error && <p role="alert">{error}</p>}
                <button disabled={busy || code.length !== 6} className="primary">
                  {busy ? 'Consultando…' : 'Consultar pase →'}
                </button>
              </form>
              {view === 'code' && (
                <button className="mobile mint" disabled={busy} onClick={() => go('scan')}>
                  <img alt="" src={'/psychology/dc737d01c9b9e16c.svg'} />
                  <b>Escanear QR</b> →
                </button>
              )}
            </div>
            <div className="blue notice">
              <img alt="" src={'/psychology/45c083ea9c0aed28.svg'} />
              Consulta solo con autorización del estudiante. El acceso queda registrado.
            </div>
          </>
        )}
      </main>
    </div>
  );
}
