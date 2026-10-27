"use client";

import React, { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  validatePasswordPolicy,
  IDENTITY_CONSTRAINTS,
} from "@campusmente/contracts";
import { authApi, ApiError } from "@/lib/api-client";
import { AuthFrame, AuthPanel, AuthHero } from "../_components/auth-layout";

const focusStyle =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#134E4A] focus-visible:ring-offset-2";
const primaryStyle = `inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#134E4A] px-3 py-2 text-[14px] font-medium text-white shadow-sm hover:bg-[#0D3D3A] disabled:cursor-not-allowed disabled:opacity-60 ${focusStyle}`;
const secondaryStyle = `inline-flex min-h-11 items-center justify-center rounded text-center text-[13px] font-medium text-[#134E4A] hover:underline ${focusStyle}`;

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  const [isInvalidToken, setIsInvalidToken] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const passwordPolicy = validatePasswordPolicy(newPassword);
  const isMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMessage(null);
    setIsExpired(false);
    setIsInvalidToken(false);

    if (!token) {
      setErrorMessage("No se proporcionó un token de restablecimiento válido.");
      return;
    }
    if (!passwordPolicy.valid) {
      setErrorMessage(
        passwordPolicy.error ||
          `La contraseña debe tener entre ${IDENTITY_CONSTRAINTS.MIN_PASSWORD_LENGTH} y ${IDENTITY_CONSTRAINTS.MAX_PASSWORD_LENGTH} caracteres.`,
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("Las contraseñas ingresadas no coinciden.");
      return;
    }

    setIsLoading(true);
    try {
      await authApi.resetPassword({ token, newPassword });
      setIsSuccess(true);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.code === "EXPIRED_RESET_TOKEN") {
          setIsExpired(true);
        } else if (err.code === "INVALID_RESET_TOKEN") {
          setIsInvalidToken(true);
        } else {
          setErrorMessage(err.message || "Error al restablecer la contraseña.");
        }
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          "Error de conexión con el servidor. Inténtalo nuevamente.",
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div role="status" aria-live="polite" id="success-reset-container">
        <h1 className="text-[26px] font-bold leading-tight tracking-tight">
          Contraseña actualizada
        </h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-[#586664]">
          Tu contraseña ha sido actualizada en el sistema. Por seguridad, todas
          las sesiones activas anteriores han sido cerradas automáticamente.
        </p>
        <Link
          href="/login"
          className={`${primaryStyle} mt-6`}
          id="go-to-login-button"
        >
          Iniciar sesión
        </Link>
      </div>
    );
  }

  if (!token || isExpired || isInvalidToken) {
    return (
      <div role="alert" aria-live="assertive">
        <h1 className="text-[26px] font-bold leading-tight tracking-tight">
          {!token
            ? "Enlace de restablecimiento incompleto"
            : isExpired
              ? "Este enlace ha expirado"
              : "Este enlace no es válido o ya fue utilizado"}
        </h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-[#586664]">
          {!token
            ? "No se encontró un token de seguridad en la dirección web. Asegúrate de hacer clic directamente en el enlace que recibiste por correo electrónico."
            : "Por motivos de seguridad y resguardo de tus registros, los enlaces de recuperación caducan tras 15 minutos y son de un solo uso."}
        </p>
        <Link
          href="/forgot-password"
          className={`${primaryStyle} mt-6`}
          id="request-new-token-button"
        >
          Solicitar un nuevo enlace
        </Link>
        <Link href="/login" className={`${secondaryStyle} mt-3 w-full`}>
          Volver al inicio de sesión
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1
        id="reset-heading"
        className="text-[26px] font-bold leading-tight tracking-tight"
      >
        Establecer nueva contraseña
      </h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-[#586664]">
        Elige una nueva contraseña para recuperar el acceso a tu cuenta.
      </p>
      <p className="mt-4 inline-flex rounded-full border border-[#DCE4DF] bg-white/60 px-3 py-1.5 text-[11px] text-[#586664]">
        Enlace seguro de uso único · Válido por 15 minutos
      </p>
      {errorMessage && (
        <div
          role="alert"
          aria-live="assertive"
          className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-[13px] text-rose-800"
        >
          <p className="font-medium">No se pudo restablecer</p>
          <p>{errorMessage}</p>
        </div>
      )}
      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-4"
        aria-labelledby="reset-heading"
        noValidate
        aria-busy={isLoading}
      >
        <div>
          <label
            htmlFor="new-password"
            className="mb-1.5 block text-[13px] font-medium"
          >
            Nueva contraseña
          </label>
          <div className="relative">
            <input
              id="new-password"
              name="newPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              placeholder="••••••••"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={isLoading}
              aria-describedby="password-rules-list"
              className="h-11 w-full rounded-lg border border-[#DCE4DF] bg-white pl-3.5 pr-12 text-[14px] hover:border-[#B7C4BE] focus:border-[#134E4A] focus:outline-none focus:ring-2 focus:ring-[#134E4A] disabled:opacity-60"
            />
            <button
              type="button"
              disabled={isLoading}
              aria-controls="new-password"
              aria-pressed={showPassword}
              aria-label={`${showPassword ? "Ocultar" : "Mostrar"} nueva contraseña`}
              onClick={() => setShowPassword(!showPassword)}
              className={`absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-lg text-[#586664] hover:text-[#134E4A] ${focusStyle}`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {showPassword && <path d="m3 3 18 18" />}
              </svg>
            </button>
          </div>
          <div
            id="password-rules-list"
            className="mt-2 text-[11px] leading-relaxed text-[#586664]"
          >
            <p>De 8 a 128 caracteres (requerido).</p>
            <p>Mayúsculas y minúsculas recomendadas.</p>
          </div>
        </div>
        <div>
          <label
            htmlFor="confirm-password"
            className="mb-1.5 block text-[13px] font-medium"
          >
            Confirmar nueva contraseña
          </label>
          <div className="relative">
            <input
              id="confirm-password"
              name="confirmPassword"
              type={showConfirmation ? "text" : "password"}
              autoComplete="new-password"
              required
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isLoading}
              aria-describedby={
                confirmPassword.length > 0 ? "match-hint" : undefined
              }
              aria-invalid={confirmPassword.length > 0 && !isMatch}
              className="h-11 w-full rounded-lg border border-[#DCE4DF] bg-white pl-3.5 pr-12 text-[14px] hover:border-[#B7C4BE] focus:border-[#134E4A] focus:outline-none focus:ring-2 focus:ring-[#134E4A] disabled:opacity-60"
            />
            <button
              type="button"
              disabled={isLoading}
              aria-controls="confirm-password"
              aria-pressed={showConfirmation}
              aria-label={`${showConfirmation ? "Ocultar" : "Mostrar"} confirmación de contraseña`}
              onClick={() => setShowConfirmation(!showConfirmation)}
              className={`absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-lg text-[#586664] hover:text-[#134E4A] ${focusStyle}`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {showConfirmation && <path d="m3 3 18 18" />}
              </svg>
            </button>
          </div>
          {confirmPassword.length > 0 && (
            <p
              id="match-hint"
              className={`mt-2 text-[11px] ${isMatch ? "text-teal-700" : "text-rose-600"}`}
            >
              {isMatch
                ? "Las contraseñas coinciden."
                : "Las contraseñas no coinciden aún."}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={isLoading || !passwordPolicy.valid || !isMatch}
          aria-busy={isLoading}
          className={primaryStyle}
          id="submit-reset-button"
        >
          {isLoading ? "Restableciendo…" : "Restablecer contraseña"}
        </button>
        <Link href="/login" className={`${secondaryStyle} w-full`}>
          Cancelar y volver al inicio de sesión
        </Link>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthFrame>
      <AuthPanel label="Restablecimiento de contraseña CampusMente">
        <div className="flex flex-1 flex-col justify-center">
          <div className="my-auto w-full py-6">
            <header className="mb-7 flex items-center gap-3.5">
              <Image
                src="/unsch-escudo.png"
                alt="Escudo de la Universidad Nacional de San Cristóbal de Huamanga"
                width={42}
                height={56}
                priority
                className="h-14 w-[42px] shrink-0 object-contain"
              />
              <div>
                <p className="text-[14px] font-semibold tracking-tight">
                  CampusMente · UNSCH
                </p>
                <p className="text-[12px] leading-relaxed text-[#586664]">
                  Dirección de Bienestar Universitario
                </p>
              </div>
            </header>
            <Suspense
              fallback={
                <p role="status" className="text-[13px] text-[#586664]">
                  Cargando verificación de seguridad...
                </p>
              }
            >
              <ResetPasswordContent />
            </Suspense>
          </div>
        </div>
        <footer className="w-full shrink-0 border-t border-[#DCE4DF] pt-5 text-[11px] leading-relaxed text-[#586664]">
          CampusMente garantiza la confidencialidad de tus datos de acuerdo a la
          Ley N.° 29733.
        </footer>
      </AuthPanel>
      <AuthHero label="Acompañamiento universitario" background="bg-[#134E4A]">
        <Image
          src="/register-campus.jpg"
          alt="Estudiantes universitarios conversando en el sendero ajardinado del campus al atardecer"
          fill
          sizes="68vw"
          priority
          className="object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D2E2B]/85 via-[#0D2E2B]/35 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 z-10 p-10 text-white xl:p-14">
          <p className="mb-4 text-xs tracking-wide text-white/80">
            Universidad Nacional de San Cristóbal de Huamanga
          </p>
          <h2 className="text-3xl font-bold leading-tight tracking-tight drop-shadow-sm lg:text-[40px]">
            Un paso más, para seguir.
          </h2>
          <p className="mt-3 text-sm text-white/90 drop-shadow-sm lg:text-base">
            Recupera el acceso y continúa tu etapa universitaria.
          </p>
          <p className="mt-6 text-xs tracking-wide text-white/80">
            Ayacucho, Perú
          </p>
        </div>
      </AuthHero>
    </AuthFrame>
  );
}
