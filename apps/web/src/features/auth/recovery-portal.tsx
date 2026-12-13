'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { createHttpClient } from '../../lib/api/http-client';
import { createRecoveryApi, mapRecoveryError } from '../../lib/api/recovery-api';

const recovery = createRecoveryApi(createHttpClient());

export function RecoveryPortalFrame({ children }: { children: ReactNode }) {
  return (
    <main className="login-shell recovery-shell">
      <div className="login-card">
        <section className="login-visual" aria-label="MenteClara UNSCH">
          <div className="login-photo" />
          <span className="login-brand">MenteClara · UNSCH</span>
          <div className="login-message">
            <h1>A tu ritmo.</h1>
            <p>Tu espacio personal en la UNSCH.</p>
          </div>
          <div className="login-orbs" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </section>
        <section className="login-panel recovery-panel">
          <div className="recovery-content">
            <a className="recovery-back" href="/login">
              ← Volver al inicio de sesión
            </a>
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}

export function RecoveryConfirmation() {
  return (
    <div className="recovery-confirmation" role="status">
      <h2>Revisa tu correo</h2>
      <p className="recovery-intro">
        Si existe una cuenta con ese correo,
        <br />
        recibirás instrucciones para continuar.
      </p>
      <a className="login-submit recovery-action" href="/login">
        Volver a iniciar sesión →
      </a>
    </div>
  );
}

export function RecoveryPortal() {
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [complete, setComplete] = useState(false);
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setNotice('');
    try {
      await recovery.request({ email });
      setEmail('');
      setComplete(true);
    } catch (error) {
      setNotice(mapRecoveryError(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <RecoveryPortalFrame>
      {complete ? (
        <RecoveryConfirmation />
      ) : (
        <>
          <h2>Recupera tu acceso</h2>
          <p className="recovery-intro">Te enviaremos instrucciones a tu correo.</p>
          {notice && (
            <p className="login-notice" role="alert">
              {notice}
            </p>
          )}
          <form className="recovery-form" method="post" onSubmit={submit} aria-busy={pending}>
            <label htmlFor="recovery-email">Correo electrónico</label>
            <input
              id="recovery-email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={255}
              required
              placeholder="correo@unsch.edu.pe"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={pending}
            />
            <button className="login-submit" type="submit" disabled={pending}>
              {pending ? 'Enviando instrucciones…' : 'Enviar instrucciones →'}
            </button>
          </form>
          <p className="recovery-return">
            <a href="/login">Volver a iniciar sesión</a>
          </p>
        </>
      )}
    </RecoveryPortalFrame>
  );
}
