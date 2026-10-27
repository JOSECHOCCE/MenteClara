"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ConsentCode, type UserConsentItemDto } from "@campusmente/contracts";
import { consentsApi } from "@/lib/api-client";

// Accepted visual exception: omit only the explicitly approved contact sentence.
// The canonical contract, version, persistence and other limitations are unchanged.
const OMITTED_CONTACT_SENTENCE =
  "Si estás atravesando una crisis emocional aguda o pensamientos de autolesión, el copiloto te derivará de inmediato a las líneas de ayuda de emergencia (**Línea 113 opción 5** del MINSA o atención presencial en Bienestar UNSCH).";

const focusStyle =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#134E4A] focus-visible:ring-offset-2";

const presentation: Record<
  string,
  {
    title: string;
    scope: string;
    summary: string;
    noteTitle: string;
    note: string;
    checkbox: string;
  }
> = {
  [ConsentCode.GENERAL_PRIVACY]: {
    title: "Privacidad y tratamiento de información",
    scope: "Para guardar autoevaluaciones",
    summary:
      "Autoriza el tratamiento de información de tus autoevaluaciones conforme a los términos vigentes. La aceptación habilita las funciones que requieren este consentimiento.",
    noteTitle: "Alcance técnico del módulo:",
    note: "El catálogo vincula este módulo al historial de evaluación y al soporte de generación de pases, sin garantizar que el pase QR opere con este módulo de forma aislada.",
    checkbox:
      "Acepto voluntariamente los términos de privacidad y tratamiento de autoevaluaciones",
  },
  [ConsentCode.LLM_LIMITS]: {
    title: "Límites del copiloto de orientación",
    scope: "Para usar el copiloto",
    summary:
      "El asistente ofrece orientación preventiva: no diagnostica, no prescribe ni sustituye a profesionales de salud. No atiende emergencias ni situaciones de crisis.",
    noteTitle: "Límites del asistente:",
    note: "Sin promesas diagnósticas ni terapéuticas. El asistente es únicamente un recurso informativo complementario.",
    checkbox:
      "Comprendo los límites y acepto voluntariamente usar el copiloto de orientación preventiva",
  },
  [ConsentCode.QR_SHARING]: {
    title: "Compartir mediante pase QR",
    scope: "Voluntario · Para generar y compartir QR",
    summary:
      "El pase QR permite compartir información de forma voluntaria. Nada se comparte automáticamente; revisa lo que compartirás antes de generar el pase.",
    noteTitle: "Revocabilidad y control directo:",
    note: "Puedes revocar este consentimiento desde Privacidad; en ese caso, los pases activos dejan de ser accesibles para terceros.",
    checkbox:
      "Acepto voluntariamente habilitar la función de generación de pase QR",
  },
};

// Restricted Markdown: only observed headings, paragraphs, ordered lists and bold.
// All other content (including HTML and link syntax) remains escaped React text.
function inlineTerms(text: string): React.ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, index) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={index}>{part.slice(2, -2)}</strong>
      ) : (
        part
      ),
    );
}

function LegalTerms({ text }: { text: string }) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  for (let index = 0; index < lines.length;) {
    const line = lines[index];
    if (!line.trim()) {
      index++;
      continue;
    }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      blocks.push(
        <h3 key={index} className="font-semibold text-[#1C2826]">
          {inlineTerms(heading[2])}
        </h3>,
      );
      index++;
    } else if (/^\d+\.\s/.test(line)) {
      const start = Number(line.match(/^\d+/)![0]);
      const items: React.ReactNode[] = [];
      const key = index;
      while (index < lines.length && /^\d+\.\s/.test(lines[index])) {
        items.push(
          <li key={index}>
            {inlineTerms(lines[index].replace(/^\d+\.\s+/, ""))}
          </li>,
        );
        index++;
      }
      blocks.push(
        <ol key={key} start={start} className="list-decimal space-y-2 pl-5">
          {items}
        </ol>,
      );
    } else {
      const key = index;
      const paragraph = [lines[index++]];
      while (
        index < lines.length &&
        lines[index].trim() &&
        !/^(#{1,6}\s|\d+\.\s)/.test(lines[index])
      )
        paragraph.push(lines[index++]);
      blocks.push(<p key={key}>{inlineTerms(paragraph.join("\n"))}</p>);
    }
  }
  return (
    <div data-legal-terms className="space-y-3 break-words">
      {blocks}
    </div>
  );
}

function ConsentIcon({ code }: { code: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
    >
      {code === ConsentCode.GENERAL_PRIVACY ? (
        <>
          <rect x="3" y="11" width="18" height="11" rx="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </>
      ) : code === ConsentCode.LLM_LIMITS ? (
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM9 10h6M12 7v6" />
      ) : (
        <path d="M3 3h7v7H3V3Zm11 0h7v7h-7V3ZM3 14h7v7H3v-7Zm11 0h7v7h-7v-7Z" />
      )}
    </svg>
  );
}

export default function ConsentPage() {
  const [consents, setConsents] = useState<UserConsentItemDto[]>([]);
  const [selectedCodes, setSelectedCodes] = useState<Record<string, boolean>>(
    {},
  );
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    async function loadConsents() {
      setIsLoading(true);
      setLoadError(false);
      try {
        const items = await consentsApi.getCurrent();
        if (!items?.length) throw new Error("Empty consent catalogue");
        if (active) {
          setConsents(items);
          setSelectedCodes({});
        }
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadConsents();
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const selected = consents.filter(
    (item) => !item.accepted && selectedCodes[item.code],
  );
  const allAlreadyAccepted =
    consents.length > 0 && consents.every((item) => item.accepted);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    if (!selected.length) {
      setFeedback({
        type: "info",
        message:
          "No has seleccionado ninguna casilla. Puedes marcar las funciones que desees habilitar o continuar explorando los recursos abiertos.",
      });
      return;
    }
    setIsSubmitting(true);
    try {
      // Record each confirmed acceptance independently, including partial success.
      for (const item of selected) {
        const result = await consentsApi.accept({
          consentCode: item.code,
          version: item.version,
        });
        if (
          result.status !== "ACCEPTED" ||
          result.version !== item.version ||
          result.consentCode !== item.code
        ) {
          throw new Error(
            "No se pudo confirmar la aceptación de la versión vigente. Intenta de nuevo.",
          );
        }
        setConsents((previous) =>
          previous.map((consent) =>
            consent.code === item.code
              ? { ...consent, accepted: true, acceptedAt: result.acceptedAt }
              : consent,
          ),
        );
        setSelectedCodes((previous) => ({ ...previous, [item.code]: false }));
      }
      setFeedback({
        type: "success",
        message:
          "Tus consentimientos han sido registrados exitosamente. Las funciones correspondientes están ahora habilitadas.",
      });
    } catch (error: unknown) {
      setFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Ocurrió un error al guardar tus consentimientos. Por favor intenta de nuevo.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      data-consent-screen
      className="min-h-screen bg-[#FAFAF7] text-[#1C2826] antialiased selection:bg-[#134E4A]/10 selection:text-[#134E4A]"
      style={{
        fontFamily:
          'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {/* Keep the legacy desktop body minimum from overriding this responsive export. */}
      <style>{"body:has([data-consent-screen]) { min-width: 0; }"}</style>
      <div className="flex min-h-screen w-full flex-col lg:flex-row">
        <aside
          aria-label="Autonomía y privacidad institucional"
          className="relative flex w-full shrink-0 flex-col border-b border-[#E3E8E5] bg-[#F5F5F0] p-6 sm:p-8 lg:w-[32%] lg:min-w-[390px] lg:max-w-[480px] lg:border-r lg:border-b-0 lg:p-10"
          style={{
            backgroundImage:
              "radial-gradient(ellipse at 80% 90%, rgba(19,78,74,0.04) 0%, transparent 60%), radial-gradient(ellipse at 10% 20%, rgba(19,78,74,0.03) 0%, transparent 50%), repeating-linear-gradient(45deg, rgba(19,78,74,0.015) 0px, rgba(19,78,74,0.015) 1px, transparent 1px, transparent 18px)",
          }}
        >
          <div className="space-y-8">
            <header className="flex items-center gap-3.5">
              <Image
                src="/unsch-escudo.png"
                width={46}
                height={62}
                alt="Escudo de la Universidad Nacional de San Cristóbal de Huamanga"
                className="h-[62px] w-[46px] shrink-0 object-contain"
              />
              <div>
                <p className="flex items-center gap-1.5 text-xs">
                  <span className="font-semibold tracking-wider uppercase">
                    CampusMente
                  </span>
                  <span className="font-medium text-[#7F918E]">· UNSCH</span>
                </p>
                <p className="mt-0.5 text-[11px] leading-tight text-[#536360]">
                  Dirección de Bienestar Universitario
                </p>
                <p className="text-[10px] tracking-tight text-[#7F918E]">
                  Ayacucho, Perú
                </p>
              </div>
            </header>
            <div className="space-y-4 pt-2 lg:pt-8">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#E3E8E5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#134E4A]">
                <svg
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                Autonomía y privacidad
              </span>
              <h2 className="text-2xl leading-snug font-semibold tracking-tight lg:text-[26px]">
                Tu bienestar, tus decisiones.
              </h2>
              <p className="text-sm leading-relaxed text-[#536360]">
                Tú decides qué funciones habilitar y puedes revisar o modificar
                tus consentimientos en cualquier momento desde{" "}
                <span className="font-medium text-[#1C2826]">Privacidad</span>.
              </p>
              <Link
                href="/dashboard/student"
                className={`inline-flex items-center gap-2 rounded pt-2 text-xs font-medium text-[#134E4A] underline-offset-4 hover:text-[#0B2F2D] hover:underline ${focusStyle}`}
              >
                ← Volver a Mi Portal
              </Link>
            </div>
            <div className="hidden space-y-2 rounded-xl border border-[#E3E8E5] bg-white p-4 sm:block">
              <p className="flex items-center gap-2 text-xs font-medium">
                <svg
                  aria-hidden="true"
                  className="h-4 w-4 text-[#134E4A]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-4M12 8h.01" />
                </svg>
                Consentimientos modulares
              </p>
              <p className="text-xs leading-normal text-[#536360]">
                Ningún módulo es obligatorio para acceder a guías
                psicoeducativas abiertas o al directorio de apoyo presencial.
              </p>
            </div>
          </div>
        </aside>

        <main
          aria-labelledby="consent-heading"
          className="min-w-0 flex-1 px-4 py-8 sm:px-8 sm:py-12 lg:px-12 lg:py-14"
        >
          <div className="mx-auto w-full max-w-[820px] space-y-8">
            <header className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-wider text-[#134E4A]">
                  BIENESTAR UNIVERSITARIO
                </p>
                <Link
                  href="/privacidad"
                  className={`inline-flex items-center gap-1.5 rounded text-xs font-medium text-[#536360] hover:text-[#134E4A] ${focusStyle}`}
                >
                  <svg
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  Revisar y revocar en Privacidad
                </Link>
              </div>
              <h1
                id="consent-heading"
                className="text-2xl font-semibold tracking-tight sm:text-3xl lg:text-[32px]"
              >
                Consentimiento informado
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#536360] sm:text-base">
                Conoce cómo funciona CampusMente y elige qué módulos deseas
                habilitar. Puedes continuar a recursos abiertos sin aceptar
                ningún módulo.
              </p>
            </header>

            {isLoading && (
              <p role="status" className="py-8">
                Cargando consentimientos vigentes...
              </p>
            )}
            {loadError && (
              <div
                role="alert"
                className="my-6 rounded-xl border border-rose-200 bg-white p-5"
              >
                <p>
                  No se pudieron cargar los consentimientos vigentes. No se ha
                  registrado ninguna aceptación.
                </p>
                <button
                  type="button"
                  onClick={() => setLoadAttempt((attempt) => attempt + 1)}
                  className={`mt-3 min-h-11 rounded px-3 font-medium text-[#134E4A] underline ${focusStyle}`}
                >
                  Reintentar carga
                </button>
              </div>
            )}
            {feedback && (
              <p
                role={feedback.type === "error" ? "alert" : "status"}
                className={`my-5 rounded-xl border p-4 text-sm leading-relaxed ${feedback.type === "error" ? "border-rose-200 bg-rose-50 text-rose-900" : "border-teal-200 bg-teal-50 text-teal-900"}`}
              >
                {feedback.message}
              </p>
            )}

            {!isLoading && !loadError && (
              <form
                onSubmit={handleSubmit}
                aria-busy={isSubmitting}
                className="space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E8E5] pt-2 pb-1">
                  <p aria-live="polite" className="text-xs text-[#536360]">
                    {selected.length} de {consents.length} módulos seleccionados
                  </p>
                  {!allAlreadyAccepted && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() =>
                        setSelectedCodes(
                          Object.fromEntries(
                            consents
                              .filter((item) => !item.accepted)
                              .map((item) => [item.code, true]),
                          ),
                        )
                      }
                      className={`rounded px-2 py-1 text-xs font-medium text-[#134E4A] hover:text-[#0B2F2D] hover:underline disabled:opacity-60 ${focusStyle}`}
                    >
                      Marcar todos los pendientes
                    </button>
                  )}
                </div>
                <div className="space-y-5">
                  {consents.map((item, index) => {
                    const inputId = `consent-${item.code.toLowerCase()}`;
                    const copy = presentation[item.code];
                    const terms =
                      item.code === ConsentCode.LLM_LIMITS
                        ? item.contentMarkdown.replace(
                            OMITTED_CONTACT_SENTENCE,
                            "",
                          )
                        : item.contentMarkdown;
                    return (
                      <article
                        key={`${item.code}-${item.version}`}
                        aria-labelledby={`${inputId}-title`}
                        className="rounded-xl border border-[#E3E8E5] bg-white p-5 transition-shadow duration-150 hover:shadow-sm sm:p-6"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4 sm:flex-nowrap">
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-xs font-semibold tracking-wider text-[#7F918E]">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0F9F8] text-[#134E4A]">
                              <ConsentIcon code={item.code} />
                            </span>
                            <div>
                              <h2
                                id={`${inputId}-title`}
                                className="text-base leading-tight font-semibold sm:text-lg"
                              >
                                {copy?.title ?? item.title}
                              </h2>
                              <p className="mt-0.5 font-mono text-[11px] break-words text-[#7F918E]">
                                {item.code} ·{" "}
                                <span className="font-sans text-[#536360]">
                                  Versión {item.version}
                                </span>
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center rounded-full border border-[#BCE1DC] bg-[#E6F4F1] px-2.5 py-0.5 text-xs font-medium text-[#134E4A]">
                            {copy?.scope ?? "Módulo independiente"}
                          </span>
                        </div>
                        <div
                          id={`${inputId}-desc`}
                          className="mt-4 space-y-2.5 border-t border-[#EEF2F0] pt-4 text-xs leading-relaxed text-[#536360] sm:text-sm"
                        >
                          <p>{copy?.summary ?? item.description}</p>
                          {copy && (
                            <div className="space-y-1 rounded-lg border border-[#EEF2F0] bg-[#F8FAF9] p-3 text-xs text-[#536360]">
                              <p className="font-medium text-[#1C2826]">
                                {copy.noteTitle}
                              </p>
                              <p>{copy.note}</p>
                            </div>
                          )}
                          <details className="rounded-lg border border-[#EEF2F0] p-3">
                            <summary
                              className={`cursor-pointer rounded font-medium text-[#134E4A] ${focusStyle}`}
                            >
                              Ver términos íntegros
                            </summary>
                            <div className="mt-3 space-y-3">
                              <p className="font-medium text-[#1C2826]">
                                Términos legales: {item.title}
                              </p>
                              <p className="font-mono text-[11px]">
                                {item.code} · Versión {item.version}
                              </p>
                              {item.description && <p>{item.description}</p>}
                              <LegalTerms text={terms} />
                            </div>
                          </details>
                        </div>
                        {item.accepted && (
                          <p className="mt-4 text-sm font-medium text-[#134E4A]">
                            ✓ Aceptado
                            {item.acceptedAt && (
                              <>
                                {" "}
                                ·{" "}
                                {new Date(item.acceptedAt).toLocaleDateString(
                                  "es-PE",
                                )}
                              </>
                            )}
                          </p>
                        )}
                        <label
                          htmlFor={inputId}
                          className={`mt-5 flex min-h-[44px] items-start gap-3.5 border-t border-[#E3E8E5] pt-4 text-xs font-medium sm:text-sm ${item.accepted ? "text-[#536360]" : "group cursor-pointer"}`}
                        >
                          <input
                            id={inputId}
                            type="checkbox"
                            name={item.code}
                            aria-label={item.title}
                            aria-describedby={`${inputId}-desc`}
                            checked={
                              item.accepted || Boolean(selectedCodes[item.code])
                            }
                            disabled={item.accepted || isSubmitting}
                            onChange={() =>
                              setSelectedCodes((previous) => ({
                                ...previous,
                                [item.code]: !previous[item.code],
                              }))
                            }
                            className={`mt-1 h-5 w-5 shrink-0 rounded accent-[#134E4A] ${focusStyle}`}
                          />
                          <span>
                            {item.accepted
                              ? "Consentimiento vigente aceptado"
                              : (copy?.checkbox ??
                                "Acepto voluntariamente los términos de este módulo")}
                          </span>
                        </label>
                      </article>
                    );
                  })}
                </div>
                <div className="flex flex-col gap-4 border-t border-[#E3E8E5] pt-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <button
                      type="submit"
                      disabled={allAlreadyAccepted || isSubmitting}
                      className={`inline-flex w-full items-center justify-center rounded-xl bg-[#134E4A] px-6 py-3 text-sm font-medium text-white shadow-sm transition-colors duration-150 hover:bg-[#0B2F2D] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto ${focusStyle}`}
                    >
                      {isSubmitting
                        ? "Guardando consentimientos..."
                        : allAlreadyAccepted
                          ? "Consentimientos al día"
                          : "Aceptar y habilitar seleccionados"}
                    </button>
                    <p className="text-[11px] text-[#7F918E]">
                      Sólo se habilitarán las funciones correspondientes a los
                      módulos aceptados.
                    </p>
                  </div>
                  <div className="flex flex-col gap-1.5 text-xs sm:items-end">
                    <Link
                      href="/dashboard/student"
                      className={`rounded py-1 font-medium text-[#134E4A] hover:underline ${focusStyle}`}
                    >
                      Continuar a recursos abiertos sin aceptar →
                    </Link>
                    <Link
                      href="/privacidad"
                      className={`rounded text-[#536360] hover:text-[#1C2826] ${focusStyle}`}
                    >
                      Consultar política de privacidad
                    </Link>
                  </div>
                </div>
              </form>
            )}
            {(isLoading || loadError) && (
              <Link
                href="/dashboard/student"
                className={`mt-4 inline-flex min-h-11 items-center rounded text-sm font-medium text-[#134E4A] hover:underline ${focusStyle}`}
              >
                Continuar a recursos abiertos sin aceptar →
              </Link>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
