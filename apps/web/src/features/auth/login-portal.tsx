'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createHttpClient } from '../../lib/api/http-client';
import {
  createAuthApi,
  mapLoginErrorToNotice,
  resolvePostLoginDestination,
} from '../../lib/api/auth-api';

const auth = createAuthApi(createHttpClient());

export function LoginPortal() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setNotice('');
    try {
      const session = await auth.login({ email, password });
      router.replace(resolvePostLoginDestination(session.user));
    } catch (error) {
      setNotice(mapLoginErrorToNotice(error).title);
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="login-shell">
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
        <section className="login-panel">
          <nav className="login-nav">
            <a href="/">← Volver al inicio</a>
            <span>Acceso universitario</span>
          </nav>
          <div className="login-content">
            <header>
              <h2>
                Bienvenido
                <br />{' '}
                <em>de vuelta.</em>
              </h2>
              <p>Ingresa con tu correo institucional para continuar.</p>
            </header>
            <div className="login-section-title">
              <span>Iniciar sesión</span>
              <i />
            </div>
            {notice && (
              <p className="login-notice" role="alert">
                {notice}
              </p>
            )}
            <form onSubmit={handleSubmit}>
              <label htmlFor="email">Correo electrónico</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="username"
                placeholder="correo@unsch.edu.pe"
                required
              />
              <label htmlFor="password">Contraseña</label>
              <div className="login-password">
                <input
                  id="password"
                  type={visible ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  placeholder="Tu contraseña"
                  required
                />
                <button
                  type="button"
                  onClick={() => setVisible(!visible)}
                  aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {visible ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
              <a className="login-forgot" href="/recuperar-contrasena">
                ¿Olvidaste tu contraseña?
              </a>
              <button className="login-submit" type="submit" disabled={pending}>
                {pending ? 'Ingresando…' : 'Iniciar sesión  →'}
              </button>
            </form>
            <div className="login-divider">
              <i />
              <span>o</span>
              <i />
            </div>
            <button
              className="login-google"
              type="button"
              disabled
              aria-describedby="google-status"
            >
              <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-1.9 4.6-4 6v5.1h6.5c3.8-3.5 6.1-8.7 6.1-14.8z"
                />
                <path
                  fill="#34A853"
                  d="M24 44c5.4 0 10-1.8 13.5-4.7L31 34.2c-1.8 1.2-4.1 1.9-7 1.9-5.2 0-9.7-3.5-11.3-8.3H6v5.2C9.3 39.5 16.1 44 24 44z"
                />
                <path
                  fill="#FBBC05"
                  d="M12.7 27.8a12 12 0 0 1 0-7.6V15H6a20 20 0 0 0 0 18l6.7-5.2z"
                />
                <path
                  fill="#EA4335"
                  d="M24 11.9c3 0 5.7 1 7.8 3l5.8-5.8C34 5.8 29.4 4 24 4 16.1 4 9.3 8.5 6 15l6.7 5.2c1.6-4.8 6.1-8.3 11.3-8.3z"
                />
              </svg>
              Continuar con Google
            </button>
            <p id="google-status" className="login-google-status">
              Disponible próximamente
            </p>
            <p className="login-register">
              ¿Primera vez aquí? <a href="/registro">Crear cuenta →</a>
            </p>
          </div>
          <p className="login-free">
            ¿Solo necesitas un minuto? <a href="/calma">Abrir ejercicio libre</a>
          </p>
        </section>
      </div>
    </main>
  );
}
