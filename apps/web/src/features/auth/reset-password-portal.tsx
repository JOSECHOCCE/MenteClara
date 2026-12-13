'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { createHttpClient } from '../../lib/api/http-client';
import {
  createRecoveryApi,
  invalidResetLinkNotice,
  isInvalidResetLinkError,
  mapRecoveryError,
  readResetToken,
} from '../../lib/api/recovery-api';
import { RecoveryPortalFrame } from './recovery-portal';

const recovery = createRecoveryApi(createHttpClient());

function clearTokenFragment() {
  window.history.replaceState(
    window.history.state,
    '',
    window.location.pathname + window.location.search,
  );
}

export function ResetPasswordForm({
  token,
  onComplete,
  onInvalidLink,
}: {
  token: string;
  onComplete: () => void;
  onInvalidLink: () => void;
}) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [visible, setVisible] = useState(false);
  const [confirmationVisible, setConfirmationVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setNotice('');
    try {
      await recovery.confirm({ token, password, confirmation });
      setPassword('');
      setConfirmation('');
      onComplete();
    } catch (error) {
      if (isInvalidResetLinkError(error)) {
        setPassword('');
        setConfirmation('');
        onInvalidLink();
      } else {
        setNotice(mapRecoveryError(error, 'confirm'));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <h2 className="recovery-reset-title">Elige una nueva contraseña</h2>
      <p className="recovery-intro" id="reset-password-hint">
        Debe tener al menos 10 caracteres.
      </p>
      {notice && (
        <p className="login-notice" role="alert">
          {notice}
        </p>
      )}
      <form className="recovery-form" method="post" onSubmit={submit} aria-busy={pending}>
        <label htmlFor="reset-password">Nueva contraseña</label>
        <div className="login-password">
          <input
            id="reset-password"
            name="password"
            type={visible ? 'text' : 'password'}
            autoComplete="new-password"
            aria-describedby="reset-password-hint"
            minLength={10}
            maxLength={128}
            required
            placeholder="Tu nueva contraseña"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={pending}
          />
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? 'Ocultar nueva contraseña' : 'Mostrar nueva contraseña'}
            aria-pressed={visible}
          >
            {visible ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
        <label htmlFor="reset-confirmation">Confirmar contraseña</label>
        <div className="login-password">
          <input
            id="reset-confirmation"
            name="confirmation"
            type={confirmationVisible ? 'text' : 'password'}
            autoComplete="new-password"
            minLength={10}
            maxLength={128}
            required
            placeholder="Repite tu contraseña"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            disabled={pending}
          />
          <button
            type="button"
            onClick={() => setConfirmationVisible(!confirmationVisible)}
            aria-label={confirmationVisible ? 'Ocultar confirmación' : 'Mostrar confirmación'}
            aria-pressed={confirmationVisible}
          >
            {confirmationVisible ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
        <button className="login-submit" type="submit" disabled={pending}>
          {pending ? 'Guardando contraseña…' : 'Guardar contraseña →'}
        </button>
      </form>
    </>
  );
}

export function ResetPasswordPortal() {
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    const parsed = readResetToken(window.location.hash);
    setToken(parsed);
    setReady(true);
    // Keep a valid fragment until completion so reloading does not discard an unused link.
    if (!parsed && window.location.hash) clearTokenFragment();
  }, []);

  function finish(success: boolean) {
    clearTokenFragment();
    setToken(null);
    setComplete(success);
  }

  return (
    <RecoveryPortalFrame>
      {!ready ? (
        <p className="recovery-intro" role="status">
          Verificando enlace…
        </p>
      ) : complete ? (
        <div className="recovery-confirmation" role="status">
          <h2>Contraseña actualizada</h2>
          <p className="recovery-intro">Ya puedes iniciar sesión con tu nueva contraseña.</p>
          <a className="login-submit recovery-action" href="/login">
            Volver a iniciar sesión →
          </a>
        </div>
      ) : token ? (
        <ResetPasswordForm
          token={token}
          onComplete={() => finish(true)}
          onInvalidLink={() => finish(false)}
        />
      ) : (
        <>
          <h2>Solicita un nuevo enlace</h2>
          <p className="recovery-intro" role="alert">
            {invalidResetLinkNotice}
          </p>
          <a className="login-submit recovery-action" href="/recuperar-contrasena">
            Solicitar instrucciones →
          </a>
        </>
      )}
    </RecoveryPortalFrame>
  );
}
