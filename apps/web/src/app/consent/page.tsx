"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ConsentCode,
  type UserConsentItemDto,
  type AcceptConsentResponseDto,
} from "@campusmente/contracts";
import { consentsApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

/**
 * Catálogo canónico inicial de respaldo por si el backend tarda en responder
 */
const DEFAULT_CONSENTS: UserConsentItemDto[] = [
  {
    code: ConsentCode.GENERAL_PRIVACY,
    version: "1.0",
    title: "Privacidad General y Tratamiento de Datos de Salud",
    description:
      "Tratamiento confidencial de autoevaluaciones de sintomatología emocional (PHQ-9 / GAD-7), cifrado de extremo a extremo (E2E) de respuestas, custodia bajo secreto profesional y la Ley N° 29733 de Protección de Datos Personales del Perú.",
    contentMarkdown:
      "Tus respuestas son estrictamente confidenciales y se almacenan cifradas. No forman parte de tu expediente académico regular ni se comparten con profesores o autoridades universitarias sin tu autorización expresa.",
    requiredFor: ["EVALUATION", "CLINICAL_SUMMARY"],
    accepted: false,
    acceptedAt: null,
  },
  {
    code: ConsentCode.LLM_LIMITS,
    version: "1.0",
    title: "Límites del Asistente Virtual / Copiloto de Orientación",
    description:
      "Claridad algorítmica: el asistente inteligente brinda psicoeducación y triaje orientativo, sin capacidad de emitir diagnósticos clínicos definitivos ni prescribir recetas médicas.",
    contentMarkdown:
      "No compartición de datos privados con terceros por defecto. Las conversaciones se procesan bajo protocolos institucionales estrictos y no se comparten con psicólogos ni terceros sin tu solicitud.",
    requiredFor: ["LLM_ORIENTATION", "CHAT_COPILOT"],
    accepted: false,
    acceptedAt: null,
  },
  {
    code: ConsentCode.QR_SHARING,
    version: "1.0",
    title: "Ficha Resumen y Pase QR de Derivación Voluntaria",
    description:
      "Generación voluntaria de un código QR temporal y cifrado para compartir únicamente con el psicólogo del Centro de Asistencia Estudiantil UNSCH al momento de la consulta presencial.",
    contentMarkdown:
      "Este código expira en 48 horas y solo tú decides cuándo presentarlo físicamente durante tu sesión presencial en la posta médica. Ninguna ficha se envía automáticamente.",
    requiredFor: ["QR_GENERATION", "CLINICAL_REFERRAL"],
    accepted: false,
    acceptedAt: null,
  },
];

export default function ConsentPage() {
  const { user } = useAuth();

  const [consents, setConsents] = useState<UserConsentItemDto[]>(DEFAULT_CONSENTS);
  // RNF-PRI-10/CA-01: Los campos sensibles comienzan deseleccionados por defecto (false)
  const [selectedCodes, setSelectedCodes] = useState<Record<string, boolean>>({
    [ConsentCode.GENERAL_PRIVACY]: false,
    [ConsentCode.LLM_LIMITS]: false,
    [ConsentCode.QR_SHARING]: false,
  });

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  // Cargar consentimientos vigentes desde el backend
  useEffect(() => {
    let isMounted = true;

    async function loadConsents() {
      try {
        const remoteConsents = await consentsApi.getCurrent();
        if (isMounted && remoteConsents && remoteConsents.length > 0) {
          setConsents(remoteConsents);
        }
      } catch {
        // En caso de modo offline o error de red, se mantiene el catálogo demo canónico
      }
    }

    loadConsents();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleToggle = (code: string) => {
    setSelectedCodes((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  const handleSelectAll = () => {
    const nextState: Record<string, boolean> = {};
    for (const item of consents) {
      if (!item.accepted) {
        nextState[item.code] = true;
      }
    }
    setSelectedCodes((prev) => ({ ...prev, ...nextState }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const codesToAccept = Object.entries(selectedCodes)
      .filter(([_, isChecked]) => isChecked)
      .map(([code]) => code);

    if (codesToAccept.length === 0) {
      setFeedback({
        type: "info",
        message:
          "No has seleccionado ninguna casilla. Puedes marcar las funciones que desees habilitar o continuar explorando los recursos abiertos.",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const acceptedResults: AcceptConsentResponseDto[] = [];

      for (const code of codesToAccept) {
        const item = consents.find((c) => c.code === code);
        const version = item?.version || "1.0";

        const res = await consentsApi.accept({
          consentCode: code as ConsentCode,
          version,
        });
        acceptedResults.push(res);
      }

      // Actualizar estado local
      setConsents((prev) =>
        prev.map((c) =>
          codesToAccept.includes(c.code)
            ? { ...c, accepted: true, acceptedAt: new Date() }
            : c,
        ),
      );

      // Limpiar selección de los ya aceptados
      setSelectedCodes({
        [ConsentCode.GENERAL_PRIVACY]: false,
        [ConsentCode.LLM_LIMITS]: false,
        [ConsentCode.QR_SHARING]: false,
      });

      setFeedback({
        type: "success",
        message:
          "Tus consentimientos han sido registrados exitosamente. Las funciones correspondientes están ahora habilitadas.",
      });
    } catch (err: any) {
      setFeedback({
        type: "error",
        message:
          err?.message ||
          "Ocurrió un error al guardar tus consentimientos. Por favor intenta de nuevo.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const allAlreadyAccepted = consents.every((c) => c.accepted);

  return (
    <div className="min-h-screen bg-[#F4F6F6] text-slate-900 flex flex-col antialiased">
      {/* 1. TopNavBar Institucional UNSCH (Google Stitch: Serene Andean Haven) */}
      <header className="w-full bg-white border-b border-slate-200/80 shadow-xs sticky top-0 z-50">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
          {/* Brand & Normativa */}
          <div className="flex items-center gap-3 sm:gap-4">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#0D6E6E] text-white flex items-center justify-center shadow-xs text-base font-bold">
                CM
              </div>
              <div className="flex flex-col">
                <span className="text-base font-bold text-[#0D6E6E] tracking-tight leading-tight">
                  CampusMente UNSCH
                </span>
                <span className="text-[11px] font-medium text-slate-500 hidden sm:inline-block">
                  Dirección de Bienestar Universitario
                </span>
              </div>
            </Link>

            <div className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200/70 text-xs font-semibold">
              <span className="text-[#0D6E6E]">⚖️</span>
              <span>Oficial • Ley de Salud Mental N° 30947</span>
            </div>
          </div>

          {/* Acciones de Navegación y Línea de Crisis */}
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/dashboard/student"
              className="text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#0D6E6E] px-3 py-1.5 rounded-lg hover:bg-slate-50 transition-colors hidden sm:inline-flex items-center gap-1"
            >
              <span>Mi Portal</span>
            </Link>

            <a
              href="tel:113"
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-lg bg-rose-100 text-rose-900 hover:bg-rose-200 border border-rose-300 text-xs sm:text-sm font-bold transition-all shadow-xs"
              aria-label="Línea de Crisis 113"
            >
              <span className="text-rose-600">🚨</span>
              <span>Línea 113</span>
              <span className="text-[11px] font-normal opacity-80 hidden md:inline">
                (Opción 5 MINSA)
              </span>
            </a>
          </div>
        </div>
      </header>

      {/* 2. Contenido Principal */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col gap-8">
        {/* Encabezado Institucional y Acreditación */}
        <section className="flex flex-col gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-[#0D6E6E] w-fit">
            <span className="text-xs">🛡️</span>
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Dirección de Bienestar Universitario • Acreditación Ética UNSCH
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0D6E6E] tracking-tight">
            Consentimiento Informado y Límites del Sistema
          </h1>

          <p className="text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
            Hola{user?.fullName ? `, ${user.fullName}` : ""}. En cumplimiento
            del marco legal de la{" "}
            <strong className="text-slate-800 font-semibold">
              Ley de Salud Mental N° 30947
            </strong>{" "}
            y la Ley N° 29733 de Protección de Datos Personales, garantizamos la
            autonomía del estudiante, el resguardo confidencial de tu
            información y la total transparencia sobre los alcances de la
            plataforma.
          </p>
        </section>

        {/* 3. Banner Ético de Crisis y Protocolo Médico (Google Stitch: Borde Rojo Acento) */}
        <section
          aria-label="Salvaguarda ética y protocolo de asistencia médica inmediata"
          className="rounded-2xl border border-rose-300/80 bg-white p-5 sm:p-6 shadow-sm relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6"
          style={{ borderLeft: "6px solid #BA1A1A" }}
        >
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 text-xl font-bold">
              ⚕️
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-slate-900">
                  Salvaguarda Ética y Protocolo de Asistencia Inmediata
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300">
                  ALERTA MÉDICA
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
                CampusMente es una herramienta de orientación psicológica
                preventiva y{" "}
                <strong className="text-slate-800">
                  no sustituye atención de emergencia médica ni psiquiátrica
                  presencial
                </strong>
                . En crisis severa acude de inmediato al Tópico UNSCH en Ciudad
                Universitaria o activa la asistencia oficial de salud.
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center">
            <a
              href="tel:113"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs sm:text-sm shadow-sm transition-all"
              aria-label="Llamar a la Línea 113 opción 5 de emergencia"
            >
              <span>📞</span>
              <span>Llamar a Línea 113 opción 5 (MINSA 24h)</span>
            </a>
          </div>
        </section>

        {/* Alerta de Feedback Accesible */}
        {feedback && (
          <div
            role="alert"
            aria-live="polite"
            className={`p-4 rounded-xl border text-sm font-semibold flex items-center gap-2 shadow-xs ${
              feedback.type === "success"
                ? "bg-teal-50 border-teal-300 text-teal-900"
                : feedback.type === "error"
                  ? "bg-rose-50 border-rose-300 text-rose-900"
                  : "bg-blue-50 border-blue-300 text-blue-900"
            }`}
          >
            <span>
              {feedback.type === "success"
                ? "✅"
                : feedback.type === "error"
                  ? "⚠️"
                  : "ℹ️"}
            </span>
            <span>{feedback.message}</span>
          </div>
        )}

        {/* 4. Módulos de Consentimiento (Tarjetas con Borde Acento #0D6E6E) */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-base sm:text-lg font-bold text-[#0D6E6E] flex items-center gap-2">
              <span>📋</span>
              <span>Módulos de Tratamiento de Información y Consentimiento</span>
            </h3>
            {!allAlreadyAccepted && (
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-xs font-bold text-[#0D6E6E] hover:underline focus:outline-none focus:ring-1 focus:ring-[#0D6E6E] rounded px-2 py-1"
              >
                Marcar todos los pendientes
              </button>
            )}
          </div>

          <div className="flex flex-col gap-5">
            {consents.map((item) => {
              const isChecked = Boolean(selectedCodes[item.code]);
              const inputId = `consent-${item.code.toLowerCase()}`;
              const isRequired = item.code !== ConsentCode.QR_SHARING;
              const accentColor =
                item.code === ConsentCode.QR_SHARING ? "#4E9F8E" : "#0D6E6E";
              const iconGlyph =
                item.code === ConsentCode.GENERAL_PRIVACY
                  ? "🛡️"
                  : item.code === ConsentCode.LLM_LIMITS
                    ? "🤖"
                    : "📱";

              return (
                <article
                  key={item.code}
                  className={`bg-white rounded-xl border p-5 sm:p-6 transition-all shadow-xs flex flex-col gap-4 ${
                    item.accepted
                      ? "border-teal-300 bg-teal-50/15"
                      : isChecked
                        ? "border-[#0D6E6E] ring-1 ring-[#0D6E6E]"
                        : "border-slate-200"
                  }`}
                  style={{ borderLeft: `5px solid ${accentColor}` }}
                >
                  {/* Encabezado de la Tarjeta */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-lg shrink-0">
                        {iconGlyph}
                      </div>
                      <div>
                        <h4 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                          {item.title}
                        </h4>
                        <p className="text-[11px] font-mono text-slate-500">
                          Identificador: {item.code} • Versión {item.version}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center">
                      {item.accepted ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-800 bg-teal-100 px-2.5 py-0.5 rounded-full border border-teal-200">
                          ✓ Aceptado
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            isRequired
                              ? "bg-teal-50 text-[#0D6E6E] border-teal-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${isRequired ? "bg-[#0D6E6E]" : "bg-slate-400"}`}
                          />
                          {isRequired ? "Requerido para evaluaciones" : "Opcional"}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Descripción y Contenido Normativo */}
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 text-xs text-slate-500 leading-relaxed">
                    {item.contentMarkdown}
                  </div>

                  {/* Checkbox Accesible (RNF-PRI-10/CA-01: Deseleccionado por Defecto) */}
                  <div className="pt-2 border-t border-slate-100">
                    <label
                      htmlFor={inputId}
                      className="flex items-start gap-3 cursor-pointer group select-none"
                    >
                      <input
                        type="checkbox"
                        id={inputId}
                        name={item.code}
                        aria-label={item.title}
                        checked={item.accepted || isChecked}
                        disabled={item.accepted || isSubmitting}
                        onChange={() => handleToggle(item.code)}
                        aria-describedby={`${inputId}-desc`}
                        className="mt-0.5 w-5 h-5 rounded border-2 border-slate-400 text-[#0D6E6E] focus:ring-[#0D6E6E] focus:ring-offset-1 transition duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                      <span className="text-xs sm:text-sm text-slate-800 group-hover:text-[#0D6E6E] transition-colors font-semibold">
                        {item.accepted
                          ? "Consentimiento vigente aceptado"
                          : "Acepto voluntariamente los términos de este módulo"}
                      </span>
                    </label>
                  </div>
                </article>
              );
            })}
          </div>

          {/* 5. Panel de Acciones y Recursos Abiertos (Google Stitch) */}
          <section className="bg-slate-50 rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <button
                type="submit"
                disabled={allAlreadyAccepted || isSubmitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#0D6E6E] hover:bg-[#0A5858] text-white font-bold text-sm transition-all duration-150 active:scale-95 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>{isSubmitting ? "⏳" : "✓"}</span>
                <span>
                  {isSubmitting
                    ? "Guardando consentimientos..."
                    : allAlreadyAccepted
                      ? "Consentimientos al día"
                      : "Aceptar y Habilitar Seleccionados"}
                </span>
              </button>

              <Link
                href="/dashboard/student"
                className="text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#0D6E6E] transition-colors flex items-center gap-1 py-1"
              >
                <span>Continuar a recursos abiertos sin aceptar</span>
                <span>→</span>
              </Link>
            </div>

            <div className="flex items-center gap-2 pt-2 text-xs text-slate-500 border-t border-slate-200">
              <span>ℹ️</span>
              <span>
                Puedes revocar o modificar tus consentimientos en cualquier
                momento desde tu configuración de privacidad institucional
                (CM-IDN-011).
              </span>
            </div>
          </section>

          {/* 6. Garantías Institucionales (Bento de 3 Micro-Bloques de Stitch) */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="bg-white p-5 rounded-xl border border-slate-200/80 space-y-1.5 shadow-xs">
              <div className="flex items-center gap-2 text-[#0D6E6E] font-bold text-sm">
                <span>⚖️</span>
                <h5>Ley N° 30947</h5>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Garantía formal de derecho a la salud mental, no discriminación
                y trato digno en el ámbito universitario.
              </p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200/80 space-y-1.5 shadow-xs">
              <div className="flex items-center gap-2 text-[#0D6E6E] font-bold text-sm">
                <span>🔒</span>
                <h5>Cifrado de Extremo a Extremo</h5>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Tus respuestas psicométricas no son legibles por personal
                administrativo ni docentes universitarios.
              </p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200/80 space-y-1.5 shadow-xs">
              <div className="flex items-center gap-2 text-[#0D6E6E] font-bold text-sm">
                <span>🤝</span>
                <h5>Autonomía Estudiantil</h5>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                El uso de autoevaluaciones es libre y voluntario; nunca punitivo
                ni obligatorio dentro de tu vida académica.
              </p>
            </div>
          </section>
        </form>
      </main>

      {/* 7. Footer Institucional UNSCH */}
      <footer className="mt-auto bg-slate-100 border-t border-slate-200">
        <div className="w-full py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-xs text-slate-500 text-center md:text-left">
            © 2026 CampusMente • Dirección de Bienestar Universitario,
            Universidad Nacional de San Cristóbal de Huamanga. Todos los
            derechos reservados.
          </div>
          <nav className="flex flex-wrap justify-center items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
            <a href="tel:113" className="hover:text-[#0D6E6E] transition-colors">
              Línea 113 Salud Mental (Opción 5)
            </a>
            <span className="text-slate-300">•</span>
            <Link
              href="/dashboard/student"
              className="hover:text-[#0D6E6E] transition-colors"
            >
              Portal del Estudiante
            </Link>
            <span className="text-slate-300">•</span>
            <span className="text-slate-400">Ley N° 29733 Datos Personales</span>
          </nav>
        </div>
      </footer>
    </div>
  );
}
