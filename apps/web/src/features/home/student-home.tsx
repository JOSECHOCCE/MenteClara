'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type {
  AuthenticatedUser,
  CheckinTrendsResponse,
  CrisisContainmentProtocolDto,
} from '@campusmente/contracts';
import { createHttpClient, ApiClientError } from '../../lib/api/http-client';
import { createAuthApi, resolvePostLoginDestination } from '../../lib/api/auth-api';
import { createStudentHomeApi } from '../../lib/api/student-home-api';
import { AssessmentIntro } from './assessment-intro';
import { AssessmentFlow } from './assessment-flow';
import { WellnessMap } from './wellness-map';
import { DiscreetPass } from './discreet-pass';
import { CalmCenter } from './calm-center';
import { Tracking } from './tracking';
import { Account, Avatar } from './account';
import { StudentModal } from './student-modal';
import { usePreferences } from './account-preferences';
import '../../app/cuenta/account.css';
import { InPersonGuide } from './in-person-guide';
import '../../app/ayuda/guide.css';
import type { CreateScreeningResponse, RecommendedToolCode } from '@campusmente/contracts';

const http = createHttpClient();
const api = createStudentHomeApi(http);
const auth = createAuthApi(http);
const slides = [
  { image: '/inicio/lectura.png', label: 'Estudiante leyendo en una banca' },
  { image: '/inicio/musica.png', label: 'Estudiante escuchando música' },
  { image: '/inicio/conversacion.png', label: 'Estudiantes conversando' },
  { image: '/inicio/cuaderno.png', label: 'Estudiante escribiendo en la biblioteca' },
  { image: '/inicio/cafe.png', label: 'Estudiante tomando café' },
];
type Panel = 'checkin' | 'guide' | 'screenings' | 'calm' | 'tracking' | 'pass' | null;
type Screenings = Awaited<ReturnType<typeof api.screenings>>;

const navigation = [
  { label: 'Inicio', icon: 'house', panel: null },
  { label: 'Mi evaluación', icon: 'clipboard', panel: 'screenings' },
  { label: 'Centro de calma', icon: 'leaf', panel: 'calm' },
  { label: 'Mi seguimiento', icon: 'chart', panel: 'tracking' },
  { label: 'Ayuda presencial', icon: 'map-pin', panel: 'guide' },
  { label: 'Mi Pase Discreto', icon: 'pass', panel: 'pass' },
] as const;

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <Image src={`/inicio/${name}.svg`} alt="" width={size} height={size} aria-hidden="true" />;
}

function Carousel() {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (paused || hovered || reducedMotion) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setCurrent((value) => (value + 1) % slides.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [paused, hovered, reducedMotion]);

  return (
    <div
      className="home-carousel"
      role="region"
      aria-label="Momentos de bienestar"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {slides.map((slide, index) => (
        <Image
          key={slide.image}
          src={slide.image}
          alt={index === current ? slide.label : ''}
          fill
          sizes="(max-width: 760px) 100vw, 286px"
          className={`home-carousel-image${index === current ? ' is-visible' : ''}`}
          priority={index === 0}
          aria-hidden={index !== current}
        />
      ))}
      <div className="home-carousel-controls" aria-label="Controles del carrusel">
        {slides.map((slide, index) => (
          <button
            key={slide.image}
            type="button"
            className={`home-carousel-dot${index === current ? ' is-active' : ''}`}
            onClick={() => setCurrent(index)}
            aria-label={`Ver imagen ${index + 1}: ${slide.label}`}
            aria-pressed={index === current}
          />
        ))}
        {!reducedMotion && (
          <button
            type="button"
            className="home-carousel-toggle"
            aria-label={paused ? 'Reproducir carrusel' : 'Pausar carrusel'}
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? '▶' : 'Ⅱ'}
          </button>
        )}
      </div>
    </div>
  );
}

function ScorePicker({
  label,
  value,
  onChange,
  hint,
  disabled = false,
}: {
  label: string;
  value: number | null;
  onChange: (value: number) => void;
  hint: string;
  disabled?: boolean;
}) {
  return (
    <fieldset className="home-score-group" disabled={disabled}>
      <legend>{label}</legend>
      <p>{hint}</p>
      <div className="home-scores">
        {[1, 2, 3, 4, 5].map((score) => (
          <label key={score} className={`home-score${value === score ? ' is-selected' : ''}`}>
            <input
              type="radio"
              name={label}
              value={score}
              checked={value === score}
              onChange={() => onChange(score)}
              required
            />
            <span>{score}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function StudentHome({
  view = 'home',
  initialTool,
  initialScreening = '',
}: {
  view?: 'home' | 'assessment' | 'calm' | 'tracking' | 'guide' | 'account' | 'pass';
  initialTool?: RecommendedToolCode | undefined;
  initialScreening?: string;
}) {
  const router = useRouter();
  const activePanel = view === 'home' ? null : view === 'assessment' ? 'screenings' : view;
  const launchTool = (code: RecommendedToolCode) => router.push('/calma?ejercicio=' + code);
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const { prefs, update, warning, remind, dismiss } = usePreferences(user?.id);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [trackingKey, setTrackingKey] = useState(0);
  const [trends, setTrends] = useState<CheckinTrendsResponse | null>(null);
  const [trendsError, setTrendsError] = useState(false);
  const [trendsLoading, setTrendsLoading] = useState(false);
  const trendsRequest = useRef(false);
  const [screenings, setScreenings] = useState<Screenings | null>(null);
  const [started, setStarted] = useState(false);
  const [report, setReport] = useState<CreateScreeningResponse | string | null>(null);
  const [screeningsError, setScreeningsError] = useState(false);
  const [guideKey, setGuideKey] = useState(0);
  const [mood, setMood] = useState<number | null>(null);
  const [sleep, setSleep] = useState<number | null>(null);
  const [load, setLoad] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [crisis, setCrisis] = useState<CrisisContainmentProtocolDto | null>(null);

  const closePanel = useCallback(() => setPanel(null), []);
  const refreshTrends = useCallback(async () => {
    if (trendsRequest.current) return;
    trendsRequest.current = true;
    setTrendsLoading(true);
    try {
      const result = await api.trends(view === 'tracking' ? '30d' : '7d');
      setTrends(result);
      setTrendsError(false);
      const today = result.series.find((item) => item.checkinDate === result.todayLima);
      if (today) {
        setMood(today.moodScore);
        setSleep(today.sleepScore);
        setLoad(today.academicLoadScore);
      }
    } catch {
      setTrendsError(true);
    } finally {
      trendsRequest.current = false;
      setTrendsLoading(false);
    }
  }, [view]);

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const current = await api.me();
        if (!active) return;
        if (current.role !== 'STUDENT' || !current.hasActiveConsent) {
          router.replace(resolvePostLoginDestination(current));
          return;
        }
        setUser(current);
        setLoading(false);
        if (view === 'guide' || view === 'account' || view === 'pass') return;
        void refreshTrends();
        void api.screenings().then(
          (data) => {
            if (active) setScreenings(data);
          },
          () => {
            if (active) setScreeningsError(true);
          },
        );
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiClientError && error.status === 401) {
          router.replace('/login');
          return;
        }
        setLoadError('No pudimos cargar tu espacio. Inténtalo de nuevo.');
        setLoading(false);
      }
    }
    void initialize();
    return () => {
      active = false;
    };
  }, [refreshTrends, router, view]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  function openPanel(next: Exclude<Panel, null>, message = '') {
    setMenuOpen(false);
    if (next === 'calm') {
      router.push('/calma');
      return;
    }
    if (next === 'pass') {
      router.push('/pase');
      return;
    }
    if (next === 'tracking') {
      if (view === 'tracking') setTrackingKey((key) => key + 1);
      else router.push('/seguimiento');
      return;
    }
    if (next === 'screenings' && view !== 'assessment') {
      router.push('/evaluacion');
      return;
    }
    if (next === 'guide') {
      if (view === 'guide') {
        setGuideKey((key) => key + 1);
        window.scrollTo(0, 0);
      } else if (message || view === 'home') router.push('/ayuda');
      else setPanel('guide');
      return;
    }
    setNotice('');
    setPanel(next);
  }

  async function saveCheckin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      mood === null ||
      sleep === null ||
      load === null ||
      saving ||
      trendsError ||
      trendsLoading ||
      !trends
    )
      return;
    setSaving(true);
    setNotice('');
    try {
      const result = await api.saveCheckin({
        moodScore: mood,
        sleepScore: sleep,
        academicLoadScore: load,
      });
      if (result.crisisDetected && result.crisisProtocol) setCrisis(result.crisisProtocol);
      setNotice('Tu check-in de hoy se guardó correctamente.');
      await refreshTrends();
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) router.replace('/login');
      else setNotice('No pudimos guardar tu check-in. Inténtalo nuevamente.');
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    try {
      await auth.logout();
      router.replace('/login');
    } catch {
      setNotice('No pudimos cerrar tu sesión. Inténtalo de nuevo.');
    }
  }

  if (loading)
    return (
      <main className="home-loading" role="status">
        Preparando tu espacio…
      </main>
    );
  if (!user)
    return (
      <main className="home-loading">
        <p role="alert">{loadError}</p>
        <button type="button" onClick={() => window.location.reload()}>
          Intentar de nuevo
        </button>
      </main>
    );
  const displayName = user.displayAlias?.trim();
  const firstName = displayName?.split(/\s+/)[0];
  const today = trends?.series.find((item) => item.checkinDate === trends.todayLima);
  const canEditCheckin = !trendsLoading && !trendsError && trends !== null;

  const sidebar = (
    <aside className="home-sidebar" aria-label="Navegación principal">
      <div className="home-sidebar-brand">
        <strong>MenteClara</strong>
        <span>UNSCH / TU ESPACIO</span>
        <button
          type="button"
          className="home-drawer-close"
          aria-label="Cerrar menú"
          onClick={() => setMenuOpen(false)}
        >
          ×
        </button>
      </div>
      <p className="home-nav-heading">TU ESPACIO</p>
      <nav className="home-nav">
        {navigation.map((item) => (
          <button
            key={item.label}
            type="button"
            className={item.panel === activePanel ? 'is-active' : ''}
            aria-current={item.panel === activePanel ? 'page' : undefined}
            onClick={() =>
              item.panel
                ? openPanel(item.panel, item.label)
                : view !== 'home'
                  ? router.push('/inicio')
                  : setMenuOpen(false)
            }
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="home-sidebar-help">
        <span>ACOMPAÑAMIENTO</span>
        <h2>¿Necesitas ayuda?</h2>
        <p>Encuentra orientación y apoyo presencial.</p>
        <button type="button" onClick={() => openPanel('guide')}>
          Ver opciones →
        </button>
      </div>
      <div className="home-sidebar-user">
        <span className="home-avatar">
          <Avatar index={prefs.avatar} />
        </span>
        <div>
          <strong>{displayName || 'Estudiante UNSCH'}</strong>
          <button
            type="button"
            aria-current={view === 'account' ? 'page' : undefined}
            onClick={() => {
              setMenuOpen(false);
              router.push('/cuenta');
            }}
          >
            Mi perfil y ajustes
          </button>
        </div>
        <button type="button" onClick={signOut} className="home-logout">
          Cerrar sesión
        </button>
      </div>
    </aside>
  );

  return (
    <main
      className={`home-shell${prefs.dark ? ' mc-dark' : ''}${prefs.reduced ? ' mc-reduced' : ''}${view === 'assessment' ? ' assessment-page' : view === 'tracking' ? ' tracking-page' : view === 'guide' ? ' guide-page' : view === 'account' ? ' account-page' : ''}`}
    >
      <div className="home-desktop-sidebar">{sidebar}</div>
      {menuOpen && (
        <div className="home-drawer-layer">
          <button
            type="button"
            className="home-drawer-backdrop"
            aria-label="Cerrar menú"
            onClick={() => setMenuOpen(false)}
          />
          {sidebar}
        </div>
      )}
      <div className="home-main">
        <header className="home-topbar">
          <button
            type="button"
            className="home-menu-button"
            aria-label="Abrir menú"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <Icon name="menu" size={21} />
          </button>
          <span className="home-mobile-brand">
            <strong>MenteClara</strong>
            <small>UNSCH</small>
          </span>
          <span className="home-breadcrumb">
            MI ESPACIO /{' '}
            {view === 'assessment'
              ? 'MI EVALUACIÓN'
              : view === 'calm'
                ? 'CENTRO DE CALMA'
                : view === 'tracking'
                  ? 'MI SEGUIMIENTO'
                  : view === 'guide'
                    ? 'AYUDA PRESENCIAL'
                    : view === 'account'
                      ? 'MI CUENTA'
                      : view === 'pass'
                        ? 'PASE DISCRETO'
                        : 'INICIO'}
          </span>
          <span className="home-university">MENTECLARA · UNSCH</span>
          <button
            className="home-avatar home-mobile-avatar"
            aria-label="Mi perfil y ajustes"
            onClick={() => router.push('/cuenta')}
          >
            <Avatar index={prefs.avatar} />
          </button>
        </header>
        {warning && <p role="status">{warning}</p>}
        {remind && (
          <div role="status" className="acct-reminder">
            Es momento de hacer una pausa.
            <button onClick={dismiss} aria-label="Cerrar aviso">
              ×
            </button>
          </div>
        )}
        {view === 'account' ? (
          <Account user={user} http={http} prefs={prefs} update={update} onSaved={setUser} />
        ) : view === 'pass' ? (
          <DiscreetPass key={initialScreening} http={http} api={api} initial={initialScreening} />
        ) : view === 'guide' ? (
          <InPersonGuide key={guideKey} api={api} />
        ) : view === 'tracking' ? (
          <Tracking
            key={trackingKey}
            api={api}
            http={http}
            name={firstName}
            trends={trends}
            failed={trendsError}
            loading={trendsLoading}
            refresh={refreshTrends}
            screenings={screenings}
            historyError={screeningsError}
            onGuide={() => openPanel('guide')}
            onTool={launchTool}
            navigate={(path) => router.push(path)}
          />
        ) : view === 'calm' ? (
          <CalmCenter
            sound={prefs.sound}
            http={http}
            initialTool={initialTool}
            onGuide={() => openPanel('guide')}
          />
        ) : view === 'assessment' ? (
          <>
            {report && (
              <WellnessMap
                key={typeof report === 'string' ? report : report.screeningId}
                initial={report}
                http={http}
                onHistory={() => openPanel('screenings')}
                onGuide={() => openPanel('guide')}
                onTool={launchTool}
              />
            )}
            {started && (
              <div hidden={Boolean(report)}>
                <AssessmentFlow
                  http={http}
                  onGuide={() => openPanel('guide')}
                  onSaved={(response) => {
                    setStarted(false);
                    setReport(response);
                    void api.screenings().then(
                      (data) => {
                        setScreenings(data);
                        setScreeningsError(false);
                      },
                      () => setScreeningsError(true),
                    );
                  }}
                />
              </div>
            )}
            {!report && !started && (
              <AssessmentIntro
                onStart={() => setStarted(true)}
                onHistory={() => openPanel('screenings')}
                onGuide={() => openPanel('guide')}
              />
            )}
          </>
        ) : (
          <div className="home-content">
            <header className="home-welcome">
              <h1>Hola{firstName ? `, ${firstName}` : ''}.</h1>
              <p>Un espacio para conocerte y cuidarte, a tu ritmo.</p>
            </header>
            <div className="home-hero-grid">
              <section className="home-assessment">
                <div className="home-assessment-copy">
                  <span className="home-eyebrow">UN PRIMER PASO</span>
                  <h2>
                    Conoce cómo
                    <br />
                    te estás sintiendo.
                  </h2>
                  <p>
                    Una evaluación breve para entender tu bienestar y encontrar orientación para ti.
                  </p>
                  <button
                    type="button"
                    className="home-primary"
                    onClick={() => openPanel('screenings')}
                  >
                    {screenings?.items.length ? 'Ver mi evaluación' : 'Empezar evaluación'}{' '}
                    <span>→</span>
                  </button>
                </div>
                <Carousel />
              </section>
              <section className="home-checkin">
                <span className="home-eyebrow">UN MOMENTO PARA TI</span>
                <h2>
                  ¿Cómo te sientes
                  <br className="home-desktop-break" /> hoy?
                </h2>
                <ScorePicker
                  label="Ánimo"
                  value={mood}
                  onChange={setMood}
                  hint="Elige del 1 (bajo) al 5 (bien)."
                  disabled={!canEditCheckin || saving}
                />
                <button
                  type="button"
                  className="home-text-action"
                  onClick={() => openPanel('checkin')}
                >
                  {today ? 'Ver mi check-in' : 'Hacer mi check-in'} <span>→</span>
                </button>
                {trendsError && (
                  <p className="home-small-error">
                    No pudimos cargar tu seguimiento.
                    <button
                      type="button"
                      disabled={trendsLoading}
                      onClick={() => void refreshTrends()}
                    >
                      {' '}
                      Reintentar
                    </button>
                  </p>
                )}
              </section>
            </div>
            <section className="home-tools" aria-labelledby="home-tools-title">
              <div className="home-section-heading">
                <div>
                  <h2 id="home-tools-title">Un momento para ti</h2>
                  <p>Pequeñas herramientas para acompañarte en tu día.</p>
                </div>
                <button type="button" onClick={() => openPanel('calm')}>
                  Ver centro de calma →
                </button>
              </div>
              <div className="home-tool-grid">
                {[
                  {
                    title: 'Respira un momento',
                    description: 'Sigue un ritmo tranquilo y vuelve a tu centro.',
                    category: 'RESPIRACIÓN',
                    symbol: '◌',
                  },
                  {
                    title: 'Vuelve al presente',
                    description: 'Un ejercicio sencillo para conectar con el aquí y ahora.',
                    category: 'ATERRIZAJE',
                    symbol: '✦',
                  },
                  {
                    title: 'Ordena tus ideas',
                    description: 'Un espacio guiado para mirar lo que piensas con calma.',
                    category: 'ACOMPAÑAMIENTO',
                    symbol: '✧',
                  },
                ].map((tool, index) => (
                  <button
                    key={tool.title}
                    type="button"
                    className={`home-tool-card home-tool-${index + 1}`}
                    onClick={() =>
                      launchTool(
                        (['BREATHING', 'GROUNDING_54321', 'COGNITIVE_REFRAMER'] as const)[index]!,
                      )
                    }
                  >
                    <span className="home-tool-symbol" aria-hidden="true">
                      {tool.symbol}
                    </span>
                    <span className="home-tool-category">{tool.category}</span>
                    <strong>{tool.title}</strong>
                    <span className="home-tool-description">{tool.description}</span>
                    <span className="home-tool-link">Explorar →</span>
                  </button>
                ))}
              </div>
            </section>
            <section className="home-guide">
              <div>
                <span className="home-eyebrow">BIENESTAR UNSCH</span>
                <h2>También puedes conversar con alguien.</h2>
                <p>Conoce cómo recibir orientación presencial en tu universidad.</p>
              </div>
              <button type="button" onClick={() => openPanel('guide')}>
                Conocer la guía →
              </button>
            </section>
            <p className="home-privacy">
              Tu espacio es personal. La orientación no sustituye la atención profesional.
            </p>
          </div>
        )}
        {notice && !panel && <p role="status">{notice}</p>}
      </div>
      {panel === 'checkin' && (
        <StudentModal title="Tu check-in de hoy" onClose={closePanel}>
          <p>Registra cómo te sientes, cómo dormiste y tu carga académica.</p>
          {today && <p>Ya registraste tu check-in de hoy. Puedes actualizarlo.</p>}
          {!trends && !trendsError && <p role="status">Cargando tu seguimiento…</p>}
          {trendsError && (
            <p role="alert">
              No pudimos comprobar tu registro.
              <button type="button" disabled={trendsLoading} onClick={() => void refreshTrends()}>
                {' '}
                Reintentar
              </button>
            </p>
          )}
          <form onSubmit={saveCheckin}>
            <ScorePicker
              label="¿Cómo está tu ánimo?"
              value={mood}
              onChange={setMood}
              hint="1: bajo · 5: bien"
              disabled={!canEditCheckin || saving}
            />
            <ScorePicker
              label="¿Cómo dormiste?"
              value={sleep}
              onChange={setSleep}
              hint="1: mal · 5: bien"
              disabled={!canEditCheckin || saving}
            />
            <ScorePicker
              label="¿Cómo sientes tu carga académica?"
              value={load}
              onChange={setLoad}
              hint="1: baja · 5: alta"
              disabled={!canEditCheckin || saving}
            />
            <button
              className="home-primary"
              type="submit"
              disabled={
                !canEditCheckin || saving || mood === null || sleep === null || load === null
              }
            >
              {saving ? 'Guardando…' : 'Guardar check-in'}
            </button>
          </form>
          {notice && (
            <p role="status" className="home-modal-notice">
              {notice}
            </p>
          )}
          {crisis && (
            <div role="alert" className="home-crisis">
              <strong>Busca apoyo ahora</strong>
              {crisis.safetySteps.map((step) => (
                <p key={step}>{step}</p>
              ))}
              {crisis.emergencyContacts.map((contact) => (
                <p key={contact.id}>
                  {contact.label}: {contact.phone || contact.description}
                </p>
              ))}
            </div>
          )}
          {trends?.deteriorationAlert.triggered && trends.deteriorationAlert.recommendation && (
            <p className="home-modal-notice">{trends.deteriorationAlert.recommendation}</p>
          )}
        </StudentModal>
      )}
      {panel === 'guide' && (
        <StudentModal title="Ayuda presencial" onClose={closePanel} wide>
          <InPersonGuide api={api} embedded />
        </StudentModal>
      )}
      {panel === 'screenings' && (
        <StudentModal title="Mi evaluación" onClose={closePanel}>
          {(!started || report) && (
            <button
              type="button"
              className="home-primary"
              onClick={() => {
                closePanel();
                setReport(null);
                setStarted(true);
                window.scrollTo(0, 0);
              }}
            >
              {started ? 'Retomar evaluación' : 'Comenzar evaluación'}
            </button>
          )}
          {screeningsError && <p role="alert">No pudimos cargar tus evaluaciones.</p>}
          {!screeningsError && !screenings && <p role="status">Cargando tus evaluaciones…</p>}
          {screenings && screenings.items.length === 0 && (
            <p>Aún no tienes evaluaciones registradas.</p>
          )}
          {screenings && screenings.items.length > 0 && (
            <>
              <h3>Evaluaciones anteriores</h3>
              <ul className="wm-history">
                {screenings.items.map((item) => (
                  <li key={item.screeningId}>
                    <button
                      onClick={() => {
                        closePanel();
                        setReport(item.screeningId);
                        window.scrollTo(0, 0);
                      }}
                    >
                      {new Intl.DateTimeFormat('es-PE', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: 'America/Lima',
                      }).format(new Date(item.completedAt))}
                      <span>Ver resultado →</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </StudentModal>
      )}
    </main>
  );
}
