"use client";

import React, { useEffect, useState, useId } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ConsentCode,
  type UserConsentItemDto,
  type RevokeConsentResponseDto,
  type DeactivateAccountResponseDto,
  type DeletionRequestResponseDto,
} from "@campusmente/contracts";
import { consentsApi, authApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

/**
 * Catálogo canónico inicial de respaldo institucional Serene Andean Haven (ADR-003)
 */
const DEFAULT_CONSENTS: UserConsentItemDto[] = [
  {
    code: ConsentCode.GENERAL_PRIVACY,
    version: "1.0",
    title: "Tratamiento General y Ficha Psicológica",
    description:
      "Autorización para el almacenamiento seguro de tu historial clínico, evaluaciones de bienestar y seguimiento en el Tópico Médico de la UNSCH, amparado estrictamente bajo el secreto profesional y la Ley N° 30947.",
    contentMarkdown:
      "Tus respuestas evaluativas son estrictamente confidenciales y se almacenan cifradas. No forman parte de tu expediente académico regular ni se comparten con terceros.",
    requiredFor: ["EVALUATION", "CLINICAL_SUMMARY"],
    accepted: true,
    acceptedAt: "2024-03-12T10:00:00.000Z",
  },
  {
    code: ConsentCode.LLM_LIMITS,
    version: "1.0",
    title: "Límites Éticos de IA y Copiloto Conversacional",
    description:
      "Comprendes y aceptas que el asistente conversacional de orientación no realiza diagnósticos clínicos definitivos ni sustituye la atención especializada del equipo de psicología de la UNSCH.",
    contentMarkdown:
      "No compartición de conversaciones privadas con terceros por defecto. Las respuestas se procesan con salvaguardas institucionales estrictas.",
    requiredFor: ["LLM_ORIENTATION", "CHAT_COPILOT"],
    accepted: true,
    acceptedAt: "2024-03-12T10:00:00.000Z",
  },
  {
    code: ConsentCode.QR_SHARING,
    version: "1.0",
    title: "Compartición Segura mediante Pase QR Clínico",
    description:
      "Permite la lectura cifrada temporal de tu estado de derivación y credencial estudiantil en el triaje médico presencial del campus universitario para agilizar tu atención prioritaria.",
    contentMarkdown:
      "El código QR expira en 48 horas y solo tú decides presentarlo presencialmente. Al revocarlo, ningún pase activo podrá ser leído.",
    requiredFor: ["QR_GENERATION", "CLINICAL_REFERRAL"],
    accepted: true,
    acceptedAt: "2024-03-12T10:00:00.000Z",
  },
];

export default function PrivacyManagementPage() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const modalTitleId = useId();
  const modalDescId = useId();

  const [consents, setConsents] =
    useState<UserConsentItemDto[]>(DEFAULT_CONSENTS);
  const [, setIsLoading] = useState<boolean>(true);

  // Estados para modal de revocación (RF-AUTH-07, RNF-USE-04)
  const [revokingConsent, setRevokingConsent] =
    useState<UserConsentItemDto | null>(null);
  const [isRevoking, setIsRevoking] = useState<boolean>(false);
  const [, setRevocationResult] = useState<RevokeConsentResponseDto | null>(
    null,
  );

  // Estados para desactivación de cuenta (RF-AUTH-08/CA-01, CA-02)
  const [showDeactivateConfirm, setShowDeactivateConfirm] =
    useState<boolean>(false);
  const [isDeactivating, setIsDeactivating] = useState<boolean>(false);
  const [, setDeactivationResult] =
    useState<DeactivateAccountResponseDto | null>(null);

  // Estados para solicitud de purga / eliminación (RF-AUTH-08/CA-03, RNF-PRI-05/CA-02)
  const [deleteConfirmationInput, setDeleteConfirmationInput] =
    useState<string>("");
  const [isRequestingDeletion, setIsRequestingDeletion] =
    useState<boolean>(false);
  const [deletionResult, setDeletionResult] =
    useState<DeletionRequestResponseDto | null>(null);

  // Notificación general de feedback
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  // Carga inicial de consentimientos
  useEffect(() => {
    let isMounted = true;
    async function loadConsents() {
      try {
        const remote = await consentsApi.getCurrent();
        if (isMounted && remote && remote.length > 0) {
          setConsents(remote);
        }
      } catch {
        // Modo offline o fallback demo canónico
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    void loadConsents();
    return () => {
      isMounted = false;
    };
  }, []);

  // Manejo de apertura de modal de revocación
  const handleOpenRevokeModal = (item: UserConsentItemDto) => {
    setRevokingConsent(item);
    setFeedback(null);
  };

  const handleCloseRevokeModal = () => {
    if (!isRevoking) {
      setRevokingConsent(null);
    }
  };

  // Manejo accesible de tecla Escape para cerrar modal (RNF-ACC-01 / RNF-ACC-05)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && revokingConsent && !isRevoking) {
        handleCloseRevokeModal();
      }
    };
    if (revokingConsent) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [revokingConsent, isRevoking]);

  // Confirmar revocación de consentimiento (RF-AUTH-07)
  const handleConfirmRevoke = async () => {
    if (!revokingConsent) return;

    setIsRevoking(true);
    setFeedback(null);

    try {
      const result = await consentsApi.revoke({
        consentCode: revokingConsent.code,
        reason:
          "Revocación voluntaria desde el Portal de Privacidad del Estudiante",
      });

      setRevocationResult(result);

      // Actualizar estado local del consentimiento revocado
      setConsents((prev) =>
        prev.map((c) =>
          c.code === revokingConsent.code
            ? { ...c, accepted: false, acceptedAt: null }
            : c,
        ),
      );

      setFeedback({
        type: "success",
        message: `Consentimiento "${revokingConsent.title}" revocado exitosamente. Las funciones asociadas han sido deshabilitadas inmediatamente (DEC-P03).`,
      });

      setRevokingConsent(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al procesar la revocación.";
      setFeedback({
        type: "error",
        message: msg,
      });
    } finally {
      setIsRevoking(false);
    }
  };

  // Desactivar cuenta temporalmente (RF-AUTH-08/CA-01, CA-02)
  const handleDeactivateAccount = async () => {
    setIsDeactivating(true);
    setFeedback(null);

    try {
      const result = await authApi.deactivateAccount({
        confirmation: "DESACTIVAR",
        reason: "Solicitud voluntaria de suspensión desde Portal de Privacidad",
      });

      setDeactivationResult(result);
      setShowDeactivateConfirm(false);
      setFeedback({
        type: "info",
        message:
          "Tu cuenta ha sido desactivada temporalmente. Cerrando tu sesión activa de inmediato...",
      });

      // Cerrar sesión y redirigir
      setTimeout(async () => {
        await logout();
        router.push("/login?deactivated=true");
      }, 2500);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error al solicitar la desactivación.";
      setFeedback({
        type: "error",
        message: msg,
      });
    } finally {
      setIsDeactivating(false);
    }
  };

  // Solicitar eliminación y purga con retención legal informada (RF-AUTH-08/CA-03, RNF-PRI-05)
  const handleRequestDeletion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmationInput.trim() !== "ELIMINAR") return;

    setIsRequestingDeletion(true);
    setFeedback(null);

    try {
      const result = await authApi.requestDeletion({
        confirmation: "ELIMINAR",
        reason: "Solicitud formal de purga por derecho de cancelación ARCO",
      });

      setDeletionResult(result);
      setDeleteConfirmationInput("");
      setFeedback({
        type: "success",
        message: `Solicitud de purga registrada con identificador: ${result.requestId}. Se ha programado la revisión conforme a la Ley N° 29733 y Ley N° 30947.`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error al solicitar la purga de datos.";
      setFeedback({
        type: "error",
        message: msg,
      });
    } finally {
      setIsRequestingDeletion(false);
    }
  };

  const activeConsentsCount = consents.filter((c) => c.accepted).length;

  return (
    <div className="min-h-full flex flex-col bg-[#F8FAFA] text-[#191C1D] selection:bg-[#0D6E6E] selection:text-white">
      {/* 1. Top Bar Institucional (TopNavBar) */}
      <header className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16 shadow-sm bg-white sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#0D6E6E] flex items-center justify-center text-white shadow-sm font-bold text-lg">
            🏛️
          </div>
          <div>
            <span className="text-base font-bold text-[#005454] tracking-tight block">
              CampusMente UNSCH
            </span>
            <span className="text-xs text-[#3E4948] block hidden sm:block">
              Universidad Nacional de San Cristóbal de Huamanga
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/student"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3E4948] hover:text-[#0D6E6E] transition-colors"
          >
            ← Volver al Dashboard
          </Link>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-grow w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {/* Notificación de feedback accesible */}
        {feedback && (
          <div
            role="alert"
            aria-live="polite"
            className={`p-4 rounded-xl border flex items-start justify-between gap-3 shadow-sm ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                : feedback.type === "error"
                  ? "bg-rose-50 border-rose-300 text-rose-900"
                  : "bg-teal-50 border-teal-300 text-teal-900"
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-medium">
              <span>
                {feedback.type === "success"
                  ? "✅"
                  : feedback.type === "error"
                    ? "⚠️"
                    : "ℹ️"}
              </span>
              <p>{feedback.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800"
              aria-label="Cerrar notificación"
            >
              ✕
            </button>
          </div>
        )}

        {/* 2. Header y Resumen de Estado */}
        <section className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-sm relative overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2 max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0D6E6E]/10 text-[#0D6E6E] text-xs font-semibold">
                🛡️ Portal Oficial de Derechos ARCO y Privacidad
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#191C1D]">
                Centro de Privacidad y Gestión de Cuenta
              </h1>
              <p className="text-sm sm:text-base text-[#3E4948] leading-relaxed">
                Tu bienestar integral en la UNSCH está respaldado por rigurosos
                estándares de confidencialidad médica y protección de datos
                personales. Aquí puedes administrar tus consentimientos
                informados, revisar los límites éticos de las herramientas de
                apoyo y ejercer tus derechos de control sobre tu información
                institucional.
              </p>
            </div>

            <div className="flex flex-col items-start md:items-end justify-center bg-[#F2F4F4] p-4 rounded-xl border border-slate-200 min-w-[240px]">
              <span className="text-xs font-semibold text-[#515F74] mb-1">
                Estado General de Privacidad
              </span>
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-xs ${
                  activeConsentsCount > 0
                    ? "bg-[#A0F2DE]/60 text-[#005548]"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                <span>{activeConsentsCount > 0 ? "✓" : "!"}</span>
                <span>
                  {activeConsentsCount === consents.length
                    ? "Todos los consentimientos vigentes"
                    : `${activeConsentsCount} de ${consents.length} activos`}
                </span>
              </div>
              <span className="text-[11px] text-[#3E4948] mt-2">
                Usuario: {user?.fullName || "Estudiante UNSCH"}
              </span>
            </div>
          </div>
        </section>

        {/* 3. Panel de Consentimientos Informados */}
        <section className="space-y-6" aria-labelledby="consents-heading">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
            <div>
              <h2
                id="consents-heading"
                className="text-xl font-bold text-[#191C1D]"
              >
                Panel de Consentimientos Informados
              </h2>
              <p className="text-xs sm:text-sm text-[#3E4948]">
                Autorizaciones activas para el procesamiento seguro de datos y
                herramientas de apoyo en CampusMente.
              </p>
            </div>
            <span className="text-xs sm:text-sm text-[#0D6E6E] font-bold">
              {activeConsentsCount} de {consents.length} activos
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {consents.map((item) => {
              const isAccepted = item.accepted;
              const isGeneralPrivacy =
                item.code === ConsentCode.GENERAL_PRIVACY;

              return (
                <div
                  key={item.code}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-4 hover:border-[#0D6E6E]/40 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                        {item.code} v{item.version}
                      </span>
                      {isAccepted ? (
                        <span className="inline-flex items-center gap-1 text-[#005548] text-xs font-bold">
                          ✓ Aceptado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400 text-xs font-bold">
                          ✕ Revocado
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-[#191C1D]">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#3E4948] leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-[#3E4948]">
                      {isAccepted && item.acceptedAt
                        ? `Otorgado el ${new Date(item.acceptedAt).toLocaleDateString("es-PE")}`
                        : "No otorgado actualmente"}
                    </span>

                    {/* Botón de Revocación si está aceptado y no es el general obligatorio de sesión */}
                    {isAccepted && !isGeneralPrivacy && (
                      <button
                        type="button"
                        onClick={() => handleOpenRevokeModal(item)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:border-red-500 hover:text-red-600 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-red-400"
                        id={`revoke-btn-${item.code}`}
                      >
                        {item.code === ConsentCode.QR_SHARING
                          ? "Revocar QR"
                          : "Revocar IA"}
                      </button>
                    )}

                    {/* Indicador para el consentimiento general */}
                    {isAccepted && isGeneralPrivacy && (
                      <span className="text-[11px] font-semibold text-[#0D6E6E]">
                        Base de Servicio
                      </span>
                    )}

                    {/* Opción de re-aceptar si fue revocado */}
                    {!isAccepted && (
                      <Link
                        href="/consent"
                        className="text-xs font-bold text-[#0D6E6E] hover:underline"
                      >
                        Re-otorgar →
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Panel de Ciclo de Vida y Seguridad de Cuenta */}
        <section
          className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-8 shadow-sm space-y-8"
          aria-labelledby="account-lifecycle-heading"
        >
          <div className="border-b border-slate-200 pb-4">
            <h2
              id="account-lifecycle-heading"
              className="text-xl font-bold text-[#191C1D]"
            >
              Ciclo de Vida y Seguridad de Cuenta
            </h2>
            <p className="text-xs sm:text-sm text-[#3E4948]">
              Gestión avanzada del acceso a tu perfil institucional y opciones
              de retención o purga de datos personales conforme a la ley
              peruana.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Opción 1: Pausar o Desactivar Cuenta */}
            <div className="bg-[#F2F4F4] p-6 rounded-2xl border border-slate-200 space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-[#191C1D] font-bold text-base">
                  <span className="text-[#0D6E6E]">🔒</span>
                  <span>Pausar o Desactivar Cuenta (RF-AUTH-08)</span>
                </div>
                <p className="text-xs sm:text-sm text-[#3E4948] leading-relaxed">
                  Cerrará de inmediato todas las sesiones activas en navegadores
                  y dispositivos, bloqueando el inicio de sesión posterior en
                  CampusMente hasta que solicites su reactivación en la
                  Dirección de Bienestar Universitario.
                </p>
              </div>

              <div>
                {!showDeactivateConfirm ? (
                  <button
                    type="button"
                    onClick={() => setShowDeactivateConfirm(true)}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-slate-800 hover:bg-slate-200 text-xs sm:text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D6E6E]"
                    id="open-deactivate-btn"
                  >
                    Desactivar mi cuenta temporalmente
                  </button>
                ) : (
                  <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl space-y-3">
                    <p className="text-xs font-bold text-amber-900">
                      ¿Estás seguro de desactivar tu cuenta ahora? Tu sesión
                      actual se cerrará inmediatamente y no podrás ingresar
                      hasta solicitar reactivación.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDeactivateAccount}
                        disabled={isDeactivating}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-700 text-xs font-bold transition-all disabled:opacity-50"
                        id="confirm-deactivate-btn"
                      >
                        {isDeactivating
                          ? "Desactivando..."
                          : "Sí, confirmar desactivación"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowDeactivateConfirm(false)}
                        disabled={isDeactivating}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-white text-xs font-semibold"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Opción 2: Solicitud de Purga de Datos (Derecho ARCO de Cancelación) */}
            <div className="bg-[#F2F4F4] p-6 rounded-2xl border border-slate-200 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-rose-800 font-bold text-base">
                  <span>🗑️</span>
                  <span>Solicitud de Purga de Datos (Cancelación ARCO)</span>
                </div>
                <p className="text-xs sm:text-sm text-[#3E4948] leading-relaxed">
                  Eliminación de credenciales y registros no esenciales.{" "}
                  <strong>Aviso legal de retención (DEC-P03):</strong> Las
                  historias clínicas y notas asistenciales previas se conservan
                  de forma obligatoria por mandato deontológico del personal de
                  salud y la Ley N° 30947.
                </p>

                <form
                  onSubmit={handleRequestDeletion}
                  className="space-y-3 pt-2"
                >
                  <div>
                    <label
                      htmlFor="delete-confirmation-input"
                      className="text-xs font-semibold text-slate-700 block mb-1"
                    >
                      Escribe{" "}
                      <span className="font-bold text-red-600">ELIMINAR</span>{" "}
                      para habilitar la solicitud:
                    </label>
                    <input
                      id="delete-confirmation-input"
                      type="text"
                      value={deleteConfirmationInput}
                      onChange={(e) =>
                        setDeleteConfirmationInput(e.target.value)
                      }
                      placeholder="ELIMINAR"
                      className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 uppercase"
                      disabled={isRequestingDeletion}
                    />
                  </div>

                  <button
                    type="submit"
                    onClick={handleRequestDeletion}
                    disabled={
                      deleteConfirmationInput.trim() !== "ELIMINAR" ||
                      isRequestingDeletion
                    }
                    className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                      deleteConfirmationInput.trim() === "ELIMINAR" &&
                      !isRequestingDeletion
                        ? "bg-red-600 text-white hover:bg-red-700 cursor-pointer shadow-sm"
                        : "bg-slate-200 text-slate-400 cursor-not-allowed"
                    }`}
                    id="submit-deletion-btn"
                  >
                    {isRequestingDeletion
                      ? "Enviando solicitud..."
                      : "Enviar Solicitud de Purga"}
                  </button>
                </form>
              </div>

              {deletionResult && (
                <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900">
                  <p className="font-bold">
                    Solicitud #{deletionResult.requestId} Registrada
                  </p>
                  <p className="text-[11px] mt-1 text-emerald-800">
                    {deletionResult.dataTreatmentNotice?.retainedData?.[0]}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 5. Bento Grid de Garantías Legales y Éticas */}
        <section className="space-y-6" aria-labelledby="legal-heading">
          <div className="border-b border-slate-200 pb-4">
            <h2 id="legal-heading" className="text-xl font-bold text-[#191C1D]">
              Garantías Legales y Marco Ético
            </h2>
            <p className="text-xs sm:text-sm text-[#3E4948]">
              Fundamentos normativos peruanos que protegen tus derechos en la
              comunidad universitaria.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#0D6E6E] text-white flex items-center justify-center font-bold">
                  ⚖️
                </div>
                <span className="text-xs font-bold text-[#0D6E6E] uppercase tracking-wider">
                  Ley N° 29733
                </span>
                <h3 className="text-base font-bold text-[#191C1D]">
                  Protección de Datos Personales
                </h3>
                <p className="text-xs sm:text-sm text-[#3E4948] leading-relaxed">
                  Garantiza que el tratamiento de tu información personal se
                  realice bajo consentimiento previo, informado, expreso e
                  inequívoco, con fines estrictamente institucionales y de
                  bienestar universitario.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100">
                <span className="text-xs text-slate-500">
                  Autoridad Nacional de Protección de Datos Personales (APDP)
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#005548] text-white flex items-center justify-center font-bold">
                  🩺
                </div>
                <span className="text-xs font-bold text-[#005548] uppercase tracking-wider">
                  Ley N° 30947
                </span>
                <h3 className="text-base font-bold text-[#191C1D]">
                  Salud Mental y Secreto Profesional
                </h3>
                <p className="text-xs sm:text-sm text-[#3E4948] leading-relaxed">
                  Asegura que toda asistencia psicológica recibida en el ámbito
                  de la UNSCH mantenga absoluta reserva médica, protegiendo al
                  estudiante de cualquier discriminación o sesgo académico.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100">
                <span className="text-xs text-slate-500">
                  Ministerio de Salud del Perú (MINSA)
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#515F74] text-white flex items-center justify-center font-bold">
                  🤝
                </div>
                <span className="text-xs font-bold text-[#515F74] uppercase tracking-wider">
                  Defensoría Universitaria
                </span>
                <h3 className="text-base font-bold text-[#191C1D]">
                  Canal de Atención Institucional
                </h3>
                <p className="text-xs sm:text-sm text-[#3E4948] leading-relaxed">
                  Instancia autónoma de la UNSCH encargada de tutelar los
                  derechos de los estudiantes y velar por el respeto al debido
                  proceso, privacidad y bienestar.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-100">
                <a
                  href="mailto:defensoria@unsch.edu.pe"
                  className="text-xs font-bold text-[#0D6E6E] hover:underline"
                >
                  Contactar: defensoria@unsch.edu.pe →
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 6. Modal / Diálogo de Advertencia de Revocación de Consentimiento (RF-AUTH-07 / RNF-USE-04) */}
      {revokingConsent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={modalTitleId}
          aria-describedby={modalDescId}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6">
            <div className="flex items-start justify-between pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-800 flex items-center justify-center font-bold text-lg">
                  ⚠️
                </div>
                <div>
                  <h3
                    id={modalTitleId}
                    className="text-lg font-bold text-slate-900"
                  >
                    Confirmar Revocación de Consentimiento
                  </h3>
                  <span className="text-xs font-bold text-red-600 block">
                    {revokingConsent.title} ({revokingConsent.code})
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseRevokeModal}
                disabled={isRevoking}
                className="text-slate-400 hover:text-slate-700 font-bold text-lg"
                aria-label="Cerrar modal"
              >
                ✕
              </button>
            </div>

            <div
              id={modalDescId}
              className="space-y-4 text-xs sm:text-sm text-slate-700"
            >
              <p className="font-semibold text-slate-900">
                Al revocar este consentimiento informado (RF-AUTH-07):
              </p>
              <ul className="space-y-2.5">
                <li className="flex items-start gap-2">
                  <span className="text-red-500 font-bold">✕</span>
                  <span>
                    <strong>1) Pases QR cancelados:</strong> Todos tus pases QR
                    activos quedarán inmediatamente cancelados e inaccesibles en
                    triaje.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-red-500 font-bold">✕</span>
                  <span>
                    <strong>2) Funciones deshabilitadas:</strong> No podrás
                    generar nuevos pases de derivación rápida ni acceder a las
                    herramientas asociadas.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-teal-700 font-bold">ℹ️</span>
                  <span>
                    <strong>3) Retención médica (DEC-P03):</strong> Las
                    atenciones y notas clínicas pasadas registradas bajo secreto
                    profesional médico no se modifican ni destruyen (Ley N°
                    30947).
                  </span>
                </li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleCloseRevokeModal}
                disabled={isRevoking}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs sm:text-sm font-semibold transition-colors"
                id="cancel-revoke-btn"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmRevoke}
                disabled={isRevoking}
                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 text-xs sm:text-sm font-bold shadow-sm transition-all disabled:opacity-50"
                id="confirm-revoke-btn"
              >
                {isRevoking
                  ? "Procesando revocación..."
                  : "Confirmar Revocación"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Footer institucional con accesibilidad WCAG 2.1 AA */}
      <footer className="w-full bg-slate-100 text-slate-700 border-t border-slate-200 mt-16 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
          <div className="space-y-1">
            <span className="text-sm font-bold text-slate-900 block">
              Universidad Nacional de San Cristóbal de Huamanga
            </span>
            <p className="text-xs text-slate-500">
              © 2024 CampusMente - Dirección de Bienestar Universitario UNSCH.
              Todos los derechos reservados.
            </p>
          </div>
          <nav
            aria-label="Enlaces de soporte y políticas"
            className="flex flex-wrap justify-center gap-4 text-xs font-semibold text-[#0D6E6E]"
          >
            <Link href="/dashboard/student" className="hover:underline">
              Dashboard Estudiante
            </Link>
            <span className="text-slate-300">|</span>
            <Link href="/consent" className="hover:underline">
              Ver Consentimientos
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
