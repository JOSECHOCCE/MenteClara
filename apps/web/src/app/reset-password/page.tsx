"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button, Input, Alert, Card } from "@campusmente/ui";
import { validatePasswordPolicy, IDENTITY_CONSTRAINTS } from "@campusmente/contracts";
import { authApi, ApiError } from "@/lib/api-client";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  const [isInvalidToken, setIsInvalidToken] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const passwordPolicy = validatePasswordPolicy(newPassword);
  const isMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      await authApi.resetPassword({
        token,
        newPassword,
      });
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
        setErrorMessage("Error de conexión con el servidor. Inténtalo nuevamente.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Estado si no se incluyó token en la URL
  if (!token && !isSuccess) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 bg-slate-50 min-h-[calc(100vh-4rem)]">
        <div className="w-full max-w-md flex flex-col gap-6 text-center">
          <Card>
            <div className="flex flex-col gap-4 py-3 items-center">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-2xl font-bold">
                ⚠️
              </div>
              <h1 className="text-xl font-bold text-slate-900" id="reset-missing-heading">
                Enlace de restablecimiento incompleto
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                No se encontró un token de seguridad en la dirección web. Asegúrate de hacer clic
                directamente en el enlace que recibiste por correo electrónico.
              </p>
              <div className="pt-2 w-full flex flex-col gap-2">
                <Link href="/forgot-password" className="w-full">
                  <Button variant="primary" className="w-full">
                    Solicitar un nuevo enlace
                  </Button>
                </Link>
                <Link
                  href="/login"
                  className="text-sm text-teal-700 hover:text-teal-800 font-medium hover:underline p-1"
                >
                  Volver al inicio de sesión
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-slate-50 min-h-[calc(100vh-4rem)]">
      <div className="w-full max-w-md flex flex-col gap-6">
        {/* Cabecera institucional */}
        <div className="text-center flex flex-col items-center gap-2">
          <Link
            href="/"
            className="flex items-center gap-2 group mb-1 focus:outline-none focus:ring-2 focus:ring-teal-500 rounded-lg p-1"
            aria-label="Ir a la página principal de CampusMente"
          >
            <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center text-white font-bold text-lg shadow-sm group-hover:bg-teal-700 transition-colors">
              CM
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900 group-hover:text-teal-700 transition-colors">
              CampusMente
            </span>
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight" id="reset-heading">
            Crear Nueva Contraseña
          </h1>
          <p className="text-sm text-slate-600 max-w-sm">
            Define una contraseña segura para proteger tu historial y evaluaciones en la plataforma.
          </p>
        </div>

        {/* Alerta de error general */}
        {errorMessage && !isExpired && !isInvalidToken && (
          <div role="alert" aria-live="assertive">
            <Alert variant="warning" title="No se pudo restablecer">
              <p>{errorMessage}</p>
            </Alert>
          </div>
        )}

        <Card>
          {isSuccess ? (
            /* Estado Exitoso */
            <div
              className="flex flex-col gap-4 text-center py-2"
              role="status"
              aria-live="polite"
              id="success-reset-container"
            >
              <div className="w-12 h-12 mx-auto rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-2xl font-bold shadow-sm">
                ✓
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                ¡Contraseña restablecida con éxito!
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Tu contraseña ha sido actualizada en el sistema. Por seguridad, todas las sesiones
                activas anteriores han sido cerradas automáticamente.
              </p>
              <div className="pt-2">
                <Link href="/login" className="w-full">
                  <Button variant="primary" className="w-full" id="go-to-login-button">
                    Iniciar Sesión Ahora
                  </Button>
                </Link>
              </div>
            </div>
          ) : isExpired || isInvalidToken ? (
            /* Estado de Enlace Caducado o Usado (HU-AUTH-03/CA-02) */
            <div
              className="flex flex-col gap-4 text-center py-2"
              role="alert"
              aria-live="assertive"
              id="expired-token-container"
            >
              <div className="w-12 h-12 mx-auto rounded-full bg-rose-100 text-rose-700 flex items-center justify-center text-2xl font-bold shadow-sm">
                ⏱️
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                {isExpired
                  ? "Este enlace ha expirado"
                  : "Este enlace ya fue utilizado o no es válido"}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Por motivos de seguridad y resguardo de tus registros, los enlaces de recuperación
                caducan tras 15 minutos y son de un solo uso.
              </p>
              <div className="pt-2 flex flex-col gap-2">
                <Link href="/forgot-password" className="w-full">
                  <Button variant="primary" className="w-full" id="request-new-token-button">
                    Solicitar un nuevo enlace
                  </Button>
                </Link>
                <Link
                  href="/login"
                  className="text-sm text-teal-700 hover:text-teal-800 font-medium hover:underline p-1"
                >
                  Volver al inicio de sesión
                </Link>
              </div>
            </div>
          ) : (
            /* Formulario para Ingresar Nueva Contraseña */
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-4"
              aria-labelledby="reset-heading"
              noValidate
            >
              <div>
                <Input
                  id="new-password"
                  label="Nueva Contraseña"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={isLoading}
                  aria-describedby="password-rules-list"
                />
              </div>

              {/* Checklist de requisitos de política */}
              <div
                id="password-rules-list"
                className="text-xs space-y-1 -mt-2 p-3 bg-slate-50 rounded-lg border border-slate-100 text-slate-600"
              >
                <p className="font-semibold text-slate-700">Requisitos de seguridad:</p>
                <p
                  className={`flex items-center gap-1.5 ${
                    newPassword.length >= 8 && newPassword.length <= 128
                      ? "text-teal-700 font-medium"
                      : "text-slate-500"
                  }`}
                >
                  <span>{newPassword.length >= 8 && newPassword.length <= 128 ? "✓" : "○"}</span>
                  De 8 a 128 caracteres (requerido)
                </p>
                <p
                  className={`flex items-center gap-1.5 ${
                    /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword)
                      ? "text-teal-700 font-medium"
                      : "text-slate-500"
                  }`}
                >
                  <span>{/[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword) ? "✓" : "○"}</span>
                  Mayúsculas y minúsculas recomendadas
                </p>
              </div>

              <div>
                <Input
                  id="confirm-password"
                  label="Confirmar Nueva Contraseña"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isLoading}
                  aria-describedby="match-hint"
                />
                {confirmPassword.length > 0 && !isMatch && (
                  <p id="match-hint" className="text-xs text-rose-600 mt-1">
                    Las contraseñas no coinciden aún.
                  </p>
                )}
                {isMatch && (
                  <p id="match-hint" className="text-xs text-teal-700 font-medium mt-1">
                    ✓ Las contraseñas coinciden.
                  </p>
                )}
              </div>

              {/* Checkbox para mostrar/ocultar contraseñas */}
              <div className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  id="show-password-toggle"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <label htmlFor="show-password-toggle" className="cursor-pointer">
                  Mostrar contraseñas
                </label>
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full mt-2"
                isLoading={isLoading}
                disabled={isLoading || !passwordPolicy.valid || !isMatch}
                id="submit-reset-button"
              >
                Restablecer Contraseña
              </Button>

              <div className="text-center pt-2 border-t border-slate-100">
                <Link
                  href="/login"
                  className="text-sm text-teal-700 hover:text-teal-800 font-medium hover:underline p-1"
                >
                  Cancelar y volver al inicio de sesión
                </Link>
              </div>
            </form>
          )}
        </Card>

        {/* Salvaguarda Ética de Crisis */}
        <div className="text-center text-xs text-slate-500">
          CampusMente garantiza la confidencialidad de tus datos de acuerdo a la Ley N° 29733.
          <br />
          Si te encuentras en una emergencia emocional, llama gratis a la{" "}
          <span className="font-semibold text-rose-700">Línea 113 opción 5</span> (Minsa).
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center p-12 text-slate-500">
          Cargando verificación de seguridad...
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
