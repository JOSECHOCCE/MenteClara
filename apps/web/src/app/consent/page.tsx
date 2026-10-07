"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@campusmente/ui";
import {
  ConsentCode,
  type UserConsentItemDto,
  type AcceptConsentResponseDto,
} from "@campusmente/contracts";
import { consentsApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

/**
 * Catálogo local de respaldo por si el backend tarda en responder
 */
const DEFAULT_CONSENTS: UserConsentItemDto[] = [
  {
    code: ConsentCode.GENERAL_PRIVACY,
    version: "1.0",
    title: "Privacidad General y Tratamiento de Datos de Salud",
    description:
      "Almacenamiento seguro y confidencial de tus respuestas de autoevaluación (PHQ-9 / GAD-7) bajo la Ley 29733 de Protección de Datos Personales del Perú.",
    contentMarkdown:
      "Tus respuestas son estrictamente confidenciales y se almacenan cifradas. No se comparten con profesores ni autoridades universitarias sin tu autorización expresa.",
    requiredFor: ["EVALUATION", "CLINICAL_SUMMARY"],
    accepted: false,
    acceptedAt: null,
  },
  {
    code: ConsentCode.LLM_LIMITS,
    version: "1.0",
    title: "Límites del Asistente Virtual / Copiloto de Orientación",
    description:
      "El asistente es un modelo de inteligencia artificial de carácter psicoeducativo y preventivo. No prescribe medicamentos ni emite diagnósticos clínicos.",
    contentMarkdown:
      "Este servicio automatizado brinda contención y recomendaciones generales. Tus conversaciones NO se comparten con psicólogos ni terceros por defecto.",
    requiredFor: ["LLM_ORIENTATION", "CHAT_COPILOT"],
    accepted: false,
    acceptedAt: null,
  },
  {
    code: ConsentCode.QR_SHARING,
    version: "1.0",
    title: "Ficha Resumen y Pase QR de Derivación Voluntaria",
    description:
      "Generación voluntaria de una ficha y código QR cifrado para facilitar tu atención presencial con el equipo de salud mental de la UNSCH.",
    contentMarkdown:
      "Tú decides si muestras el código QR al profesional de salud mental. Ninguna ficha se envía de forma automática ni pública a redes institucionales.",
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

  // 1. Cargar consentimientos vigentes desde el backend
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
    <div className="min-h-screen bg-[#F4F6F6] text-slate-800 py-8 px-4 sm:px-6 lg:px-8 flex flex-col items-center">
      <main className="w-full max-w-3xl flex flex-col gap-6">
        {/* Encabezado Institucional (Serene Andean Haven) */}
        <header className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col gap-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs font-semibold text-[#0D6E6E] uppercase tracking-wider">
              CampusMente UNSCH • Privacidad y Ética
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Ley 29733 de Protección de Datos
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0D6E6E] tracking-tight">
            Consentimiento Informado y Límites del Sistema
          </h1>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Hola{user?.fullName ? `, ${user.fullName}` : ""}. En CampusMente
            respetamos tu autonomía y privacidad. Aquí puedes revisar las
            finalidades de cada función y decidir libremente qué consentimientos
            otorgar. Puedes usar recursos abiertos sin habilitar funciones
            sensibles.
          </p>
        </header>

        {/* Salvaguarda Ética y Soporte de Crisis (RNF-EXP-03 / RF-LLM-01) */}
        <section
          aria-label="Información de emergencia y límites clínicos"
          className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full bg-rose-600 animate-pulse shrink-0"
                aria-hidden="true"
              />
              <h2 className="text-base font-bold text-rose-950">
                Aviso Importante sobre Límites del Sistema y Atención de Urgencias
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-rose-800 leading-relaxed">
              CampusMente es una herramienta de orientación psicológica
              preventiva y psicoeducación.{" "}
              <strong>
                No sustituye el diagnóstico clínico profesional, la psicoterapia
                presencial ni los servicios de emergencia médica.
              </strong>
            </p>
            <p className="text-xs text-rose-700">
              Si estás en una situación de riesgo emocional o crisis severa, llama
              inmediatamente a la{" "}
              <strong>Línea 113 opción 5 (MINSA Perú)</strong>, disponible las 24
              horas, gratis y confidencial.
            </p>
          </div>

          <div className="shrink-0">
            <a
              href="tel:113"
              className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 text-white font-semibold text-xs sm:text-sm rounded-lg hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 shadow-sm transition-colors"
              aria-label="Llamar a la Línea 113 opción 5 de emergencia"
            >
              📞 Llamar Línea 113
            </a>
          </div>
        </section>

        {/* Alerta de Estado / Retroalimentación */}
        {feedback && (
          <div
            role="alert"
            aria-live="polite"
            className={`p-4 rounded-xl border text-sm font-medium ${
              feedback.type === "success"
                ? "bg-teal-50 border-teal-300 text-teal-900"
                : feedback.type === "error"
                  ? "bg-rose-50 border-rose-300 text-rose-900"
                  : "bg-blue-50 border-blue-300 text-blue-900"
            }`}
          >
            {feedback.message}
          </div>
        )}

        {/* Formulario de Consentimientos */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-bold text-slate-800">
              Módulos Disponibles para Consentimiento
            </h2>
            {!allAlreadyAccepted && (
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-xs font-semibold text-[#0D6E6E] hover:underline focus:outline-none focus:ring-1 focus:ring-[#0D6E6E] rounded px-1"
              >
                Marcar todos los pendientes
              </button>
            )}
          </div>

          <div className="flex flex-col gap-4">
            {consents.map((item) => {
              const isChecked = Boolean(selectedCodes[item.code]);
              const inputId = `consent-${item.code.toLowerCase()}`;

              return (
                <div
                  key={item.code}
                  className={`bg-white border rounded-xl p-5 sm:p-6 transition-all shadow-sm ${
                    item.accepted
                      ? "border-teal-300 bg-teal-50/20"
                      : isChecked
                        ? "border-[#0D6E6E] ring-1 ring-[#0D6E6E]"
                        : "border-slate-200"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    {/* Control de Selección Accesible (RNF-PRI-10/CA-01: Deseleccionado por defecto) */}
                    <div className="flex items-center justify-center min-w-[44px] min-h-[44px] shrink-0">
                      <input
                        type="checkbox"
                        id={inputId}
                        name={item.code}
                        checked={item.accepted || isChecked}
                        disabled={item.accepted || isSubmitting}
                        onChange={() => handleToggle(item.code)}
                        aria-describedby={`${inputId}-desc`}
                        className="w-5 h-5 text-[#0D6E6E] rounded border-slate-300 focus:ring-2 focus:ring-[#0D6E6E] focus:ring-offset-2 disabled:opacity-75 disabled:cursor-not-allowed cursor-pointer"
                      />
                    </div>

                    <div className="flex-1 flex flex-col gap-2 text-left">
                      <div className="flex items-center justify-between flex-wrap gap-1">
                        <label
                          htmlFor={inputId}
                          className="font-bold text-base text-slate-900 cursor-pointer flex items-center gap-2"
                        >
                          {item.title}
                          <span className="text-xs font-mono font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                            v{item.version}
                          </span>
                        </label>

                        {item.accepted && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 bg-teal-100 px-2.5 py-0.5 rounded-full">
                            ✓ Aceptado
                          </span>
                        )}
                      </div>

                      <p
                        id={`${inputId}-desc`}
                        className="text-xs sm:text-sm text-slate-600 leading-relaxed"
                      >
                        {item.description}
                      </p>

                      <div className="mt-1 bg-slate-50 border border-slate-200/80 rounded-lg p-3 text-xs text-slate-500">
                        <p>{item.contentMarkdown}</p>
                      </div>

                      <div className="text-[11px] text-slate-400 font-medium">
                        Aplica a:{" "}
                        <span className="font-mono">
                          {item.requiredFor.join(", ")}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Botones de Acción */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 mt-2">
            <Link
              href="/dashboard/student"
              className="text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D6E6E] rounded px-2 py-1 transition-colors order-2 sm:order-1"
            >
              ← Continuar a recursos abiertos sin aceptar
            </Link>

            <div className="flex items-center gap-3 w-full sm:w-auto order-1 sm:order-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={isSubmitting}
                disabled={allAlreadyAccepted || isSubmitting}
                className="w-full sm:w-auto bg-[#0D6E6E] hover:bg-[#0A5858] text-white font-bold px-6 py-2.5 shadow-sm"
              >
                {allAlreadyAccepted
                  ? "Consentimientos al día"
                  : "Aceptar y Habilitar Seleccionados"}
              </Button>
            </div>
          </div>
        </form>

        {/* Pie Institucional */}
        <footer className="text-center text-xs text-slate-400 py-4 flex flex-col gap-1">
          <p>
            Universidad Nacional de San Cristóbal de Huamanga • Dirección de
            Bienestar Universitario
          </p>
          <p>
            Si deseas revocar tus consentimientos en cualquier momento, podrás
            hacerlo desde tu panel de configuración de privacidad (CM-IDN-011).
          </p>
        </footer>
      </main>
    </div>
  );
}
