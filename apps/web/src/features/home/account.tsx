import Image from 'next/image';
import { useEffect, useState, type FormEvent } from 'react';
import {
  AuthenticatedUserSchema,
  RevokeConsentResponseSchema,
  type AuthenticatedUser,
  type CurrentConsentResponse,
  type FacultyCatalogItem,
} from '@campusmente/contracts';
import { createAuthApi } from '../../lib/api/auth-api';
import { createConsentApi } from '../../lib/api/consent-api';
import { createRecoveryApi } from '../../lib/api/recovery-api';
import { ApiClientError, type createHttpClient } from '../../lib/api/http-client';
import type { Preferences } from './account-preferences';
import { StudentModal } from './student-modal';

const avatars = [
  '/cuenta/retrato.svg',
  '/evaluacion/animo.svg',
  '/evaluacion/sueno.svg',
  '/evaluacion/ansiedad.svg',
];
const avatarNames = ['Retrato', 'Sol', 'Luna', 'Hoja'];
const icons = {
  person: 'M19 21v-1a7 6 0 0 0-14 0v1 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  lock: 'M5 10H19V21H5Z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  mail: 'M3 5H21V19H3Z M3 6L12 13L21 6',
  school: 'M2 9L12 4L22 9L12 14Z M6 12v5q6 4 12 0v-5 M22 9v7',
  prefs:
    'M3 6H8 M12 6H21 M3 17H13 M17 17H21 M12 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  shield: 'M12 2L21 6V11Q20 19 12 22Q4 19 3 11V6Z M8 12l3 3 5-6',
  exit: 'M10 3H4V21H10 M10 12H22 M17 7l5 5-5 5',
  bell: 'M5 11a7 7 0 0 1 14 0l2 6H3Z M10 20q2 3 4 0',
  motion: 'M2 8h8q5 0 3-4 M2 12h16q6 0 3-5 M6 16h8q5 0 3 5',
  sound: 'M3 9h4l5-5v16l-5-5H3Z M16 8q4 4 0 8 M19 5q6 7 0 14',
  book: 'M3 4h5q4 0 4 3 0-3 4-3h5v15h-5q-4 0-4 2 0-2-4-2H3Z M12 7v14',
  time: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
  check: 'M4 12l5 5L20 6',
  edit: 'M4 16L17 3l4 4L8 20l-5 1Z M14 6l4 4',
};
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={icons[name]} />
    </svg>
  );
}
export function Avatar({ index }: { index: number }) {
  return (
    <span className={'acct-avatar avatar-' + index}>
      <Image src={avatars[index] ?? avatars[0]!} alt="" width={116} height={116} />
    </span>
  );
}

type Page = 'profile' | 'privacy' | 'preferences' | 'edit' | 'consent';
type Props = {
  user: AuthenticatedUser;
  http: ReturnType<typeof createHttpClient>;
  prefs: Preferences;
  update: (changes: Partial<Preferences>) => void;
  onSaved: (user: AuthenticatedUser) => void;
};
const dialogs = {
  logout: ['¿Cerrar sesión?', 'Saldrás de MenteClara en este dispositivo.', 'Cerrar sesión'],
  all: [
    '¿Cerrar todas las sesiones?',
    'Se cerrará tu sesión aquí y en los demás dispositivos donde hayas ingresado.',
    'Cerrar sesiones',
  ],
  reset: [
    'Restablecer contraseña',
    'Solicita un enlace de recuperación para tu correo institucional.',
    'Solicitar enlace',
  ],
  revoke: [
    '¿Revocar el consentimiento?',
    'Se anularán tus pases activos. Para volver a usar tu espacio tendrás que aceptar el consentimiento otra vez.',
    'Revocar',
  ],
  time: [
    'Hora del recordatorio',
    'Elige cuándo recibir el aviso de tu registro diario. Hora de Lima.',
    'Guardar hora',
  ],
} as const;
type Action = keyof typeof dialogs;
const times = [
  ['08:00', '8:00 a. m.'],
  ['13:00', '1:00 p. m.'],
  ['20:00', '8:00 p. m.'],
] as const;

export function Account({ user, http, prefs, update, onSaved }: Props) {
  const [page, setPage] = useState<Page>('profile');
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [faculties, setFaculties] = useState<FacultyCatalogItem[]>([]);
  const [consent, setConsent] = useState<CurrentConsentResponse | null>(null);
  const [alias, setAlias] = useState('');
  const [faculty, setFaculty] = useState('');
  const [school, setSchool] = useState('');
  const [cycle, setCycle] = useState(1);
  const [avatar, setAvatar] = useState(0);
  const [time, setTime] = useState(prefs.time);
  const [retry, setRetry] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const schools = faculties.find((f) => f.code === faculty)?.schools ?? [];
  const record = consent?.consent;

  useEffect(() => {
    let active = true;
    function fail(e: unknown) {
      if (!active) return;
      if (e instanceof ApiClientError && e.status === 401) window.location.replace('/login');
      else setLoadFailed(true);
    }
    setLoadFailed(false);
    if (page === 'edit') {
      void createAuthApi(http)
        .faculties()
        .then((data) => {
          if (active) setFaculties(data.faculties);
        }, fail);
    }
    if (page === 'privacy' || page === 'consent') {
      void createConsentApi(http)
        .current()
        .then((data) => {
          if (active) setConsent(data);
        }, fail);
    }
    return () => {
      active = false;
    };
  }, [http, page, retry]);

  function open(next: Page) {
    if (next === 'edit') {
      setAlias(user.displayAlias ?? '');
      setFaculty(user.school?.facultyCode ?? '');
      setSchool(user.schoolId ?? '');
      setCycle(user.academicCycle ?? 1);
      setAvatar(prefs.avatar);
    }
    setError('');
    setNotice('');
    setLoadFailed(false);
    setPage(next);
    window.scrollTo(0, 0);
  }
  function promptFor(next: Action | null) {
    if (busy) return;
    setTime(prefs.time);
    setError('');
    setNotice('');
    setAction(next);
  }
  function failed(e: unknown) {
    if (e instanceof ApiClientError && e.status === 401) window.location.replace('/login');
    else
      setError(
        e instanceof ApiClientError && e.status === 400
          ? e.message
          : 'No se pudo completar la operación. Inténtalo nuevamente.',
      );
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || alias.trim().length < 2 || !schools.some((s) => s.id === school)) return;
    setBusy(true);
    setError('');
    try {
      const result = AuthenticatedUserSchema.parse(
        await http.post('/api/v1/auth/profile', {
          displayAlias: alias.trim(),
          schoolId: school,
          academicCycle: cycle,
        }),
      );
      if (result.id !== user.id || result.role !== 'STUDENT') throw new Error();
      onSaved(result);
      update({ avatar });
      open('profile');
      setNotice('Cambios guardados.');
    } catch (e) {
      failed(e);
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!action || busy) return;
    setBusy(true);
    setError('');
    try {
      if (action === 'time') update({ time });
      else if (action === 'reset') {
        await createRecoveryApi(http).request({ email: user.email });
        setNotice('Revisa tu correo institucional para continuar con el restablecimiento.');
      } else if (action === 'revoke') {
        const result = RevokeConsentResponseSchema.parse(
          await http.post('/api/v1/consents/revoke'),
        );
        if (!result.revoked) throw new Error();
        window.location.replace('/consentimiento');
        return;
      } else {
        if (action === 'all') await http.post('/api/v1/auth/logout-all');
        else await createAuthApi(http).logout();
        window.location.replace('/login');
        return;
      }
      setAction(null);
    } catch (e) {
      failed(e);
    } finally {
      setBusy(false);
    }
  }
  const data = [
    ['mail', 'Correo institucional', user.email],
    ['school', 'Facultad', user.school?.facultyName],
    ['book', 'Escuela profesional', user.school?.name],
    ['time', 'Ciclo académico', user.academicCycle ? 'Ciclo ' + user.academicCycle : null],
  ] as const;
  const editing = page === 'edit';
  const detail = page === 'consent' || editing;
  return (
    <section className="acct">
      {detail ? (
        <>
          <button
            disabled={busy}
            className="acct-link"
            onClick={() => open(editing ? 'profile' : 'privacy')}
          >
            ←　{editing ? 'Mi perfil' : 'Privacidad y seguridad'}
          </button>
          <h1>{editing ? 'Editar perfil' : 'Consentimiento informado'}</h1>
        </>
      ) : (
        <>
          <h1>Mi cuenta</h1>
          <nav aria-label="Secciones de la cuenta">
            {(
              [
                ['profile', 'person', 'Mi perfil'],
                ['privacy', 'shield', 'Privacidad'],
                ['preferences', 'prefs', 'Preferencias'],
              ] as const
            ).map(([key, icon, title]) => (
              <button
                key={key}
                aria-current={key === page ? 'page' : undefined}
                onClick={() => open(key)}
              >
                <Icon name={icon} />
                {title}
                {key === 'privacy' && <span> y seguridad</span>}
              </button>
            ))}
          </nav>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      {!action && error && <p role="alert">{error}</p>}
      {loadFailed && (
        <p role="alert">
          No pudimos cargar los datos.{' '}
          <button className="acct-link" onClick={() => setRetry((r) => r + 1)}>
            Reintentar
          </button>
        </p>
      )}
      {page === 'profile' && (
        <>
          <div className="acct-hero">
            <Avatar index={prefs.avatar} />
            <div>
              <h2>{user.displayAlias || 'Estudiante'}</h2>
              <p>Estudiante · UNSCH</p>
            </div>
            <button className="home-primary" onClick={() => open('edit')}>
              Editar perfil
            </button>
          </div>
          <div className="acct-grid">
            <section className="acct-card">
              <h2>Mis datos</h2>
              {data.map(([icon, label, value]) => (
                <div className="acct-row" key={icon}>
                  <Icon name={icon} />
                  <div>
                    <strong>{label}</strong>
                    <p>{value || 'Sin registrar'}</p>
                  </div>
                </div>
              ))}
            </section>
            <button className="acct-card acct-blue" onClick={() => open('privacy')}>
              <Image src="/evaluacion/seguridad.svg" width={54} height={54} alt="" />
              <h2>Tus datos y permisos</h2>
              <p>Consulta lo que aceptaste al crear tu cuenta y revisa tus opciones.</p>
              <strong>Revisar privacidad →</strong>
            </button>
            <button className="acct-card acct-peach" onClick={() => promptFor('logout')}>
              <strong>
                <Icon name="exit" />
                Cerrar sesión　→
              </strong>
              <p>Sal de MenteClara en este dispositivo.</p>
            </button>
          </div>
        </>
      )}
      {editing && (
        <form onSubmit={save}>
          <fieldset disabled={busy}>
            <div className="acct-choices">
              <div>
                <h2>Elige tu avatar</h2>
                <p>Se guardará en este navegador.</p>
              </div>
              <div>
                {avatarNames.map((name, i) => (
                  <button
                    key={name}
                    type="button"
                    aria-label={name}
                    aria-pressed={avatar === i}
                    onClick={() => setAvatar(i)}
                  >
                    <Avatar index={i} />
                  </button>
                ))}
              </div>
            </div>
            <div className="acct-card acct-inputs">
              <label>
                Nombre o alias
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                />
              </label>
              <label>
                Facultad
                <select
                  required
                  value={faculty}
                  onChange={(e) => {
                    setFaculty(e.target.value);
                    setSchool('');
                  }}
                >
                  <option value="">Selecciona tu facultad</option>
                  {faculties.map((f) => (
                    <option key={f.id} value={f.code}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Escuela profesional
                <select required value={school} onChange={(e) => setSchool(e.target.value)}>
                  <option value="">Selecciona tu escuela</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Ciclo académico
                <select value={cycle} onChange={(e) => setCycle(Number(e.target.value))}>
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i} value={i + 1}>
                      Ciclo {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <p>Tu correo institucional se mantiene vinculado a tu cuenta.</p>
            </div>
            <div className="acct-actions">
              <button type="button" onClick={() => open('profile')}>
                Cancelar
              </button>
              <button
                type="submit"
                className="home-primary"
                disabled={!schools.some((s) => s.id === school) || alias.trim().length < 2}
              >
                {busy ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </fieldset>
        </form>
      )}
      {page === 'privacy' && (
        <>
          <div className="acct-card acct-blue acct-consent">
            <Image src="/evaluacion/seguridad.svg" alt="" width={132} height={132} />
            <small>
              {consent?.hasActiveConsent ? 'Consentimiento activo' : 'Consentimiento informado'}
            </small>
            <h2>Tú decides sobre tus datos</h2>
            <p>Revisa qué autorizaste y para qué se usa tu información.</p>
            <button className="acct-link" onClick={() => open('consent')}>
              Ver consentimiento →
            </button>
          </div>
          <section className="acct-card">
            <h2>Seguridad de la cuenta</h2>
            <button className="acct-row" onClick={() => promptFor('reset')}>
              <Icon name="lock" />
              <span>
                <strong>Restablecer contraseña</strong>
                <small>Recibe un enlace por correo.</small>
              </span>
              →
            </button>
            <button className="acct-row" onClick={() => promptFor('all')}>
              <Icon name="exit" />
              <span>
                <strong>Cerrar todas las sesiones</strong>
                <small>Incluye este dispositivo.</small>
              </span>
              →
            </button>
          </section>
          <div className="acct-card acct-peach acct-revoke">
            <div>
              <h2>Revocar consentimiento</h2>
              <p>Podrás revisar las consecuencias antes de confirmar.</p>
            </div>
            <button className="acct-link" onClick={() => promptFor('revoke')}>
              Revisar y revocar →
            </button>
          </div>
        </>
      )}
      {page === 'consent' && (
        <>
          {!consent && !loadFailed && <p role="status">Consultando tu consentimiento…</p>}
          {consent && (
            <section className="acct-card">
              <h2>
                {consent.hasActiveConsent ? 'Lo que autorizaste' : 'Sin consentimiento activo'}
              </h2>
              {record &&
                (
                  [
                    [
                      'book',
                      'Orientación preventiva',
                      consent.disclaimers.preventiveOrientationOnly,
                      record.acceptedScreening,
                    ],
                    [
                      'shield',
                      'Procesamiento con IA',
                      consent.disclaimers.aiSafeProcessing,
                      record.acceptedAiProcessing,
                    ],
                    [
                      'prefs',
                      'Estadísticas anonimizadas',
                      consent.disclaimers.anonymizedStatsOptional,
                      record.acceptedAnonymizedStats,
                    ],
                  ] as const
                ).map(([icon, title, description, accepted]) => (
                  <div key={title} className="acct-row">
                    <Icon name={icon} />
                    <div>
                      <strong>{title}</strong>
                      <p>{description}</p>
                      <b>{accepted && consent.hasActiveConsent ? 'Autorizado' : 'No autorizado'}</b>
                    </div>
                  </div>
                ))}
              {record && (
                <p>
                  Versión {record.version} · Aceptada el{' '}
                  {new Date(record.acceptedAt).toLocaleDateString('es-PE', {
                    dateStyle: 'long',
                    timeZone: 'America/Lima',
                  })}
                </p>
              )}
            </section>
          )}
          <div className="acct-actions">
            <button className="home-primary" onClick={() => open('privacy')}>
              Volver a privacidad
            </button>
            {consent?.hasActiveConsent && (
              <button className="acct-danger" onClick={() => promptFor('revoke')}>
                Revocar consentimiento
              </button>
            )}
          </div>
        </>
      )}
      {page === 'preferences' && (
        <>
          <section className="acct-card">
            <h2>Apariencia</h2>
            <div className="acct-themes">
              {['Claro', 'Oscuro'].map((title, i) => (
                <button
                  key={title}
                  aria-pressed={prefs.dark === !!i}
                  onClick={() => update({ dark: !!i })}
                >
                  <Image
                    src={i ? '/evaluacion/sueno.svg' : '/evaluacion/animo.svg'}
                    alt=""
                    width={86}
                    height={86}
                  />
                  <strong>{title}</strong>
                  <span>{i ? 'Tonos suaves para la noche' : 'Luz natural y verdes suaves'}</span>
                  <i>{prefs.dark === !!i && '✓'}</i>
                </button>
              ))}
            </div>
          </section>
          <section className="acct-card">
            <h2>Tu experiencia</h2>
            {(
              [
                ['reduced', 'motion', 'Reducir animaciones', 'Menos movimiento en pantalla.'],
                ['sound', 'sound', 'Sonidos de respiración', 'Señales para inhalar y exhalar.'],
                [
                  'reminder',
                  'bell',
                  'Recordatorio diario',
                  'Un aviso cuando tengas MenteClara abierta y visible.',
                ],
              ] as const
            ).map(([key, icon, title, desc]) => (
              <button
                key={key}
                role="switch"
                aria-checked={prefs[key]}
                className="acct-row"
                onClick={() => update({ [key]: !prefs[key] })}
              >
                <Icon name={icon} />
                <span>
                  <strong>{title}</strong>
                  <small>{desc}</small>
                </span>
                <i />
              </button>
            ))}
            {prefs.reminder && (
              <button className="acct-row" onClick={() => promptFor('time')}>
                <Icon name="time" />
                <span>Hora del aviso</span>
                {times.find(([v]) => v === prefs.time)?.[1]}　→
              </button>
            )}
          </section>
          <p>
            Estas preferencias se guardan en este navegador. El aviso solo dirá «Es momento de hacer
            una pausa».
          </p>
        </>
      )}
      {action && (
        <StudentModal title={dialogs[action][0]} onClose={() => promptFor(null)}>
          <p>{dialogs[action][1]}</p>
          {action === 'time' && (
            <div className="acct-times">
              {times.map(([value, label]) => (
                <button key={value} aria-pressed={time === value} onClick={() => setTime(value)}>
                  {label}
                </button>
              ))}
            </div>
          )}
          {action === 'reset' && <p>{user.email}</p>}
          {error && <p role="alert">{error}</p>}
          <div className="acct-actions">
            <button disabled={busy} onClick={() => promptFor(null)}>
              Cancelar
            </button>
            <button
              disabled={busy}
              className={
                'home-primary' + (action === 'time' || action === 'reset' ? '' : ' acct-confirm')
              }
              onClick={confirm}
            >
              {busy ? 'Espera…' : dialogs[action][2]}
            </button>
          </div>
        </StudentModal>
      )}
    </section>
  );
}
