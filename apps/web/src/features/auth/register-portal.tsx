'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { PublicFacultiesResponse } from '@campusmente/contracts';
import { useRouter } from 'next/navigation';
import { createAuthApi } from '../../lib/api/auth-api';
import { createHttpClient } from '../../lib/api/http-client';

const auth = createAuthApi(createHttpClient());

export function RegisterPortal() {
  const router = useRouter();
  const [faculties, setFaculties] = useState<PublicFacultiesResponse['faculties']>([]);
  const [faculty, setFaculty] = useState('');
  const [school, setSchool] = useState('');
  const [cycle, setCycle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [alias, setAlias] = useState('');
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [catalogError, setCatalogError] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    auth.faculties().then(
      (result) => {
        if (active) setFaculties(result.faculties);
      },
      () => {
        if (active) setCatalogError(true);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const schools = faculties.find((item) => item.id === faculty)?.schools ?? [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (alias.trim().length === 1) {
      setNotice('El alias debe tener al menos 2 caracteres.');
      return;
    }
    setPending(true);
    setNotice('');
    try {
      await auth.register({
        email,
        password,
        schoolId: school,
        academicCycle: Number(cycle),
        ...(alias.trim() ? { displayAlias: alias } : {}),
      });
      router.replace('/consentimiento');
    } catch {
      setNotice('No pudimos crear la cuenta. Revisa tus datos o inténtalo de nuevo.');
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
        <section className="login-panel register-panel">
          <div className="register-content">
            <a className="register-back" href="/login">
              ← Volver al inicio de sesión
            </a>
            {
              <>
                <h1>Crear cuenta</h1>
                <p className="register-intro">Comienza con tus datos universitarios.</p>
                {notice && (
                  <p className="login-notice" role="alert">
                    {notice}
                  </p>
                )}
                {catalogError && (
                  <p className="login-notice" role="alert">
                    No pudimos cargar las facultades. Actualiza la página para intentarlo
                    nuevamente.
                  </p>
                )}
                <form className="register-form" onSubmit={submit}>
                  <label htmlFor="register-email">Correo electrónico</label>
                  <input
                    id="register-email"
                    type="email"
                    autoComplete="email"
                    placeholder="correo@unsch.edu.pe"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                  <label htmlFor="register-password">Contraseña</label>
                  <div className="login-password">
                    <input
                      id="register-password"
                      type={visible ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={10}
                      maxLength={128}
                      required
                      placeholder="Al menos 10 caracteres"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setVisible(!visible)}
                      aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {visible ? 'Ocultar' : 'Mostrar'}
                    </button>
                  </div>
                  <label htmlFor="register-alias">Alias (opcional)</label>
                  <input
                    id="register-alias"
                    minLength={2}
                    maxLength={120}
                    placeholder="Cómo quieres que te llamemos"
                    value={alias}
                    onChange={(event) => setAlias(event.target.value)}
                  />
                  <div className="register-academic">
                    <div>
                      <label htmlFor="register-faculty">Facultad</label>
                      <select
                        id="register-faculty"
                        value={faculty}
                        onChange={(event) => {
                          setFaculty(event.target.value);
                          setSchool('');
                        }}
                        required
                      >
                        <option value="">Selecciona tu facultad</option>
                        {faculties.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="register-school">Escuela profesional</label>
                      <select
                        id="register-school"
                        value={school}
                        onChange={(event) => setSchool(event.target.value)}
                        required
                        disabled={!faculty}
                      >
                        <option value="">Selecciona tu escuela</option>
                        {schools.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <label htmlFor="register-cycle">Ciclo académico</label>
                  <select
                    id="register-cycle"
                    required
                    value={cycle}
                    onChange={(event) => setCycle(event.target.value)}
                  >
                    <option value="">Selecciona tu ciclo</option>
                    {Array.from({ length: 12 }, (_, index) => (
                      <option key={index + 1} value={index + 1}>
                        {index + 1}
                      </option>
                    ))}
                  </select>
                  <button className="login-submit" type="submit" disabled={pending || catalogError}>
                    {pending ? 'Creando cuenta…' : 'Crear cuenta  →'}
                  </button>
                </form>
                <p className="login-register">
                  ¿Ya tienes cuenta? <a href="/login">Iniciar sesión</a>
                </p>
              </>
            }
          </div>
        </section>
      </div>
    </main>
  );
}
