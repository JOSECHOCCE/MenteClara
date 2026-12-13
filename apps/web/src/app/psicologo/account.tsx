import { useEffect, useState, type FormEvent } from 'react';
import type { AuthenticatedUser } from '@campusmente/contracts';
import { ApiClientError, type createHttpClient } from '../../lib/api/http-client';
import './account.css';

export function initials(name: string | null) {
  return (
    name
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase() || 'PS'
  );
}

const path = '/api/v1/auth/professional';
type Profile = { displayAlias: string | null; professionalLicense: string | null };
type Props = {
  user: AuthenticatedUser;
  http: ReturnType<typeof createHttpClient>;
  busy: boolean;
  setBusy: (value: boolean) => void;
  onSave: (name: string) => void;
};

export function ProfessionalAccount({ user, http, busy, setBusy, onSave }: Props) {
  const [profile, setProfile] = useState<Profile>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [notice, setNotice] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    http
      .get(path)
      .then((value) => {
        if (active) setProfile(value as Profile);
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiClientError && [401, 403].includes(error.status))
          location.replace('/login');
        else setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [http, attempt]);

  async function submit(event: FormEvent<HTMLFormElement>, passwordForm = false) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const field = (key: string) => String(fields.get(key) ?? '');
    setNotice('');
    setPasswordError('');
    setBusy(true);
    try {
      if (passwordForm) {
        const currentPassword = field('currentPassword');
        const password = field('password');
        if (password !== field('confirm')) return setPasswordError('Las contraseñas no coinciden.');
        if (password === currentPassword)
          return setPasswordError('Elige una contraseña diferente.');
        await http.post(path + '/password', { currentPassword, password });
        location.replace('/login');
      } else {
        const displayAlias = field('name').trim();
        if (displayAlias.length < 2) return setNotice('Ingresa tu nombre completo.');
        const saved = (await http.post(path, {
          displayAlias,
          professionalLicense: field('license').trim() || null,
        })) as Profile;
        setProfile(saved);
        onSave(saved.displayAlias || displayAlias);
        setNotice('Cambios guardados.');
      }
    } catch (error) {
      const status = error instanceof ApiClientError ? error.status : 0;
      if (status === 401 || status === 403) return location.replace('/login');
      const show = passwordForm ? setPasswordError : setNotice;
      show(
        status === 429
          ? 'Demasiados intentos. Espera unos minutos.'
          : status === 400 && passwordForm
            ? 'Revisa la contraseña actual.'
            : 'No se pudo guardar. Inténtalo de nuevo.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="professional">
      <h1>Mi cuenta</h1>
      <div className="pair">
        <section className="card">
          <div className="badge">
            <span>{initials(user.displayAlias)}</span>
            <div>
              <small>Psicología · UNSCH</small>
              <h2>{user.displayAlias || 'Perfil profesional'}</h2>
            </div>
          </div>
          {profile ? (
            <form onSubmit={(event) => void submit(event)}>
              <label>
                Nombres y apellidos
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="name"
                  defaultValue={profile.displayAlias ?? ''}
                />
              </label>
              <label>
                Correo institucional
                <input type="email" value={user.email} readOnly />
              </label>
              <label>
                Número de colegiatura
                <input
                  name="license"
                  inputMode="numeric"
                  pattern="[0-9]{1,24}"
                  maxLength={24}
                  placeholder="Solo números"
                  defaultValue={profile.professionalLicense ?? ''}
                />
              </label>
              <button className="primary" disabled={busy}>
                Guardar cambios
              </button>
              {notice && <p role="status">{notice}</p>}
            </form>
          ) : loadFailed ? (
            <button
              onClick={() => {
                setLoadFailed(false);
                retry(attempt + 1);
              }}
            >
              No se pudo cargar. Reintentar →
            </button>
          ) : (
            <p role="status">Cargando perfil…</p>
          )}
        </section>
        <section className="mint">
          <img alt="" src="/psychology/bc2eff4a5ebf7e6f.svg" />
          <h2>Seguridad</h2>
          <p>
            Al cambiar tu contraseña se cerrarán todas tus sesiones. Vuelve a ingresar con la nueva
            clave.
          </p>
          <button
            className="toggle"
            disabled={busy}
            aria-expanded={expanded}
            onClick={() => {
              setExpanded(!expanded);
              setPasswordError('');
            }}
          >
            {expanded ? 'Cancelar' : 'Cambiar contraseña →'}
          </button>
          {expanded && (
            <form onSubmit={(event) => void submit(event, true)}>
              <input type="hidden" autoComplete="username" value={user.email} />
              <label>
                Contraseña actual
                <input
                  autoComplete="current-password"
                  type="password"
                  name="currentPassword"
                  required
                  maxLength={128}
                />
              </label>
              <label>
                Nueva contraseña
                <input
                  type="password"
                  autoComplete="new-password"
                  name="password"
                  required
                  minLength={10}
                  maxLength={128}
                  placeholder="Mínimo 10 caracteres"
                />
              </label>
              <label>
                Confirmar contraseña
                <input
                  type="password"
                  autoComplete="new-password"
                  name="confirm"
                  required
                  minLength={10}
                  maxLength={128}
                />
              </label>
              {passwordError && <p role="alert">{passwordError}</p>}
              <button className="primary" disabled={busy}>
                Guardar y cerrar sesiones
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
