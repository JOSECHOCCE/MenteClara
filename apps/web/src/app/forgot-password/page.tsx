"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button, Input, Alert, Card } from "@campusmente/ui";
import { isValidEmail } from "@campusmente/contracts";
import { authApi, ApiError } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage("Por favor, ingresa tu correo electrónico institucional.");
      return;
    }

    if (!isValidEmail(trimmedEmail)) {
      setErrorMessage("Por favor, ingresa un correo electrónico válido (ej. usuario@unsch.edu.pe).");
      return;
    }

    setIsLoading(true);

    try {
      await authApi.forgotPassword({ email: trimmedEmail });
      // Respuesta siempre exitosa / genérica para mitigar enumeración (RF-AUTH-04/CA-01, HU-AUTH-03/CA-01)
      setIsSuccess(true);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message || "Error al procesar la solicitud.");
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Error de conexión con el servidor. Inténtalo nuevamente.");
      }
    } finally {
      setIsLoading(false);
    }
  };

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
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight" id="forgot-heading">
            Recuperar Contraseña
          </h1>
          <p className="text-sm text-slate-600 max-w-sm">
            Ingresa tu correo institucional UNSCH para recibir un enlace seguro de restablecimiento.
          </p>
        </div>

        {/* Alerta de error */}
        {errorMessage && (
          <div role="alert" aria-live="assertive">
            <Alert variant="warning" title="Atención">
              <p>{errorMessage}</p>
            </Alert>
          </div>
        )}

        {/* Tarjeta con formulario o confirmación de éxito */}
        <Card>
          {isSuccess ? (
            <div
              className="flex flex-col gap-4 text-center py-2"
              role="status"
              aria-live="polite"
              id="success-recovery-container"
            >
              <div className="w-12 h-12 mx-auto rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-2xl font-bold shadow-sm">
                ✓
              </div>
              <h2 className="text-lg font-bold text-slate-900">Solicitud enviada correctamente</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Si la cuenta existe y está activa, recibirás un correo electrónico con instrucciones
                en los próximos minutos. Por seguridad, el enlace caducará en 15 minutos.
              </p>
              <div className="p-3 bg-slate-100 rounded-lg text-xs text-slate-600 text-left">
                <strong>¿No lo encuentras?</strong> Revisa tu carpeta de correo no deseado (spam) o
                vuelve a solicitar el enlace si han transcurrido más de 15 minutos.
              </div>
              <div className="pt-2 flex flex-col gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsSuccess(false);
                    setEmail("");
                  }}
                  className="w-full"
                >
                  Solicitar para otro correo
                </Button>
                <Link
                  href="/login"
                  className="text-sm text-teal-700 hover:text-teal-800 font-semibold hover:underline mt-1 focus:outline-none focus:ring-2 focus:ring-teal-500 rounded p-1"
                >
                  Volver al inicio de sesión
                </Link>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-4"
              aria-labelledby="forgot-heading"
              noValidate
            >
              <Input
                id="email"
                label="Correo Electrónico Institucional"
                type="email"
                autoComplete="email"
                required
                placeholder="tu.usuario@unsch.edu.pe"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                aria-describedby="email-hint"
              />
              <p id="email-hint" className="text-xs text-slate-500 -mt-2">
                Ingresa el correo con el que registraste tu cuenta universitaria.
              </p>

              <Button
                type="submit"
                variant="primary"
                className="w-full mt-2"
                isLoading={isLoading}
                id="submit-forgot-button"
              >
                Enviar Enlace de Recuperación
              </Button>

              <div className="text-center pt-2 border-t border-slate-100">
                <Link
                  href="/login"
                  className="text-sm text-teal-700 hover:text-teal-800 font-medium hover:underline focus:outline-none focus:ring-2 focus:ring-teal-500 rounded p-1"
                >
                  ← Volver al inicio de sesión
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
