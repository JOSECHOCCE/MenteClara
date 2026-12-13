'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { CurrentConsentResponse } from '@campusmente/contracts';
import { ApiClientError, createHttpClient } from '../../lib/api/http-client';
import { createConsentApi } from '../../lib/api/consent-api';

const consentApi = createConsentApi(createHttpClient());

export function ConsentPortal() {
  const [current, setCurrent] = useState<CurrentConsentResponse | null>(null);
  const [screening, setScreening] = useState(false);
  const [ai, setAi] = useState(false);
  const [stats, setStats] = useState(false);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    consentApi
      .current()
      .then(
        (result) => {
          if (active) setCurrent(result);
        },
        (error: unknown) => {
          if (!active) return;
          setNotice(
            error instanceof ApiClientError && error.status === 401
              ? 'Inicia sesión para revisar tu consentimiento.'
              : 'No pudimos cargar el consentimiento. Inténtalo nuevamente.',
          );
        },
      )
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!current || !screening || !ai || saving) return;
    setSaving(true);
    setNotice('');
    try {
      const result = await consentApi.accept({
        version: current.currentVersion,
        acceptedScreening: screening,
        acceptedAiProcessing: ai,
        acceptedAnonymizedStats: stats,
      });
      setCurrent(result);
    } catch {
      setNotice('No pudimos guardar tu decisión. Inténtalo nuevamente.');
    } finally {
      setSaving(false);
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
        <section className="login-panel consent-panel">
          <div className="consent-content">
            <p className="consent-brand">MenteClara · UNSCH</p>
            <h2>Consentimiento informado</h2>
            <p className="consent-intro">Antes de continuar, revisa y elige.</p>
            {loading && <p role="status">Cargando consentimiento…</p>}
            {notice && (
              <p className="login-notice" role="alert">
                {notice}
              </p>
            )}
            {!loading && !current && <a href="/login">Volver al inicio de sesión</a>}
            {current?.hasActiveConsent ? (
              <div role="status" className="consent-saved">
                <p>Tu consentimiento está registrado.</p>
                <p>Ya puedes continuar a tu espacio personal.</p>
                <a href="/inicio">Ir a mi espacio</a>
              </div>
            ) : (
              current && (
                <form onSubmit={submit}>
                  <label className="consent-option">
                    <input
                      type="checkbox"
                      checked={screening}
                      onChange={(event) => setScreening(event.target.checked)}
                    />
                    <span>
                      <strong>Orientación preventiva</strong>
                      <small>Necesario para el tamizaje</small>
                      <span>{current.disclaimers.preventiveOrientationOnly}</span>
                    </span>
                  </label>
                  <label className="consent-option">
                    <input
                      type="checkbox"
                      checked={ai}
                      onChange={(event) => setAi(event.target.checked)}
                    />
                    <span>
                      <strong>Procesamiento asistido por IA</strong>
                      <small>Necesario para el tamizaje</small>
                      <span>{current.disclaimers.aiSafeProcessing}</span>
                    </span>
                  </label>
                  <label className="consent-option">
                    <input
                      type="checkbox"
                      checked={stats}
                      onChange={(event) => setStats(event.target.checked)}
                    />
                    <span>
                      <strong>Estadísticas anonimizadas</strong>
                      <small>Opcional</small>
                      <span>{current.disclaimers.anonymizedStatsOptional}</span>
                    </span>
                  </label>
                  <p className="consent-revoke">Puedes revocar tu consentimiento más adelante.</p>
                  <button
                    className="login-submit"
                    type="submit"
                    disabled={!screening || !ai || saving}
                  >
                    {saving ? 'Guardando…' : 'Aceptar y continuar'}
                  </button>
                  <a className="consent-back" href="/">
                    Volver al inicio
                  </a>
                  <p className="consent-version">Versión {current.currentVersion}</p>
                </form>
              )
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
