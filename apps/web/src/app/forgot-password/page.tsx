"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { isValidEmail } from "@campusmente/contracts";
import { authApi, ApiError } from "@/lib/api-client";
import { AuthFrame, AuthPanel, AuthHero } from "../_components/auth-layout";

const focusStyle =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#134E4A] focus-visible:ring-offset-2";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage(
        "Por favor, ingresa tu correo electrónico institucional.",
      );
      return;
    }

    if (!isValidEmail(trimmedEmail)) {
      setErrorMessage(
        "Por favor, ingresa un correo electrónico válido (ej. usuario@unsch.edu.pe).",
      );
      return;
    }

    setIsLoading(true);

    try {
      await authApi.forgotPassword({ email: trimmedEmail });
      // Respuesta genérica para mitigar enumeración (RF-AUTH-04/CA-01, HU-AUTH-03/CA-01).
      setIsSuccess(true);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message || "Error al procesar la solicitud.");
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

  return (
    <AuthFrame>
      <AuthPanel label="Recuperación de acceso CampusMente">
        <div className="flex flex-1 flex-col justify-center">
          <div className="my-auto w-full py-6">
            <header className="mb-7 flex items-center gap-3.5">
              <Image
                src="/unsch-escudo.png"
                alt="Escudo de la Universidad Nacional de San Cristóbal de Huamanga"
                width={58}
                height={78}
                priority
                className="h-12 w-auto shrink-0 object-contain"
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

            {errorMessage && (
              <div
                role="alert"
                aria-live="assertive"
                className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-[13px] text-rose-800"
              >
                {errorMessage}
              </div>
            )}

            {isSuccess ? (
              <div
                role="status"
                aria-live="polite"
                id="success-recovery-container"
              >
                <h1 className="text-[26px] font-bold leading-tight tracking-tight">
                  Revisa tu correo
                </h1>
                <p className="mt-3 text-[13.5px] leading-relaxed text-[#586664]">
                  Si existe una cuenta activa asociada a ese correo, recibirás
                  instrucciones para restablecer tu contraseña.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsSuccess(false);
                    setEmail("");
                  }}
                  className={`mt-6 h-11 w-full rounded-lg border border-[#DCE4DF] bg-white text-[14px] font-medium text-[#134E4A] hover:bg-neutral-50 ${focusStyle}`}
                >
                  Solicitar otro enlace
                </button>
              </div>
            ) : (
              <>
                <h1
                  id="forgot-heading"
                  className="text-[26px] font-bold leading-tight tracking-tight"
                >
                  Recuperar contraseña
                </h1>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#586664]">
                  Ingresa el correo con el que creaste tu cuenta y te
                  indicaremos cómo recuperar el acceso.
                </p>
                <form
                  onSubmit={handleSubmit}
                  className="mt-6"
                  aria-labelledby="forgot-heading"
                  noValidate
                >
                  <label
                    htmlFor="email"
                    className="mb-1.5 block text-[13px] font-medium"
                  >
                    Correo electrónico
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="tu.correo@ejemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    aria-describedby="email-hint"
                    className="h-11 w-full rounded-lg border border-[#DCE4DF] bg-white px-3.5 text-[14px] placeholder:text-[#586664]/60 hover:border-[#B7C4BE] focus:border-[#134E4A] focus:outline-none focus:ring-2 focus:ring-[#134E4A] disabled:opacity-60"
                  />
                  <p
                    id="email-hint"
                    className="mt-2 text-[11px] text-[#586664]"
                  >
                    Usa el mismo correo que registraste en CampusMente.
                  </p>
                  <button
                    type="submit"
                    id="submit-forgot-button"
                    disabled={isLoading}
                    aria-busy={isLoading}
                    className={`mt-6 min-h-11 w-full rounded-lg bg-[#134E4A] px-3 py-2 text-[14px] font-medium text-white shadow-sm hover:bg-[#0D3D3A] disabled:cursor-wait disabled:opacity-60 ${focusStyle}`}
                  >
                    {isLoading ? "Enviando…" : "Enviar enlace de recuperación"}
                  </button>
                </form>
              </>
            )}
            <div className="mt-5 text-center">
              <Link
                href="/login"
                className={`rounded text-[13px] font-medium text-[#134E4A] hover:underline ${focusStyle}`}
              >
                Volver al inicio de sesión
              </Link>
            </div>
          </div>
        </div>

        <footer className="w-full shrink-0 border-t border-[#DCE4DF] pt-5 text-[11px] leading-relaxed text-[#586664]">
          CampusMente garantiza la confidencialidad de tus datos de acuerdo a la
          Ley N° 29733.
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
        <div className="absolute bottom-0 left-0 right-0 z-10 max-w-2xl p-10 text-white xl:p-14">
          <h2 className="text-3xl font-bold leading-tight tracking-tight drop-shadow-sm lg:text-[40px]">
            Retoma tu camino, a tu ritmo.
          </h2>
          <p className="mt-3 text-sm font-normal tracking-wide text-white/90 drop-shadow-sm lg:text-base">
            Estamos aquí para acompañarte en tu etapa universitaria.
          </p>
        </div>
      </AuthHero>
    </AuthFrame>
  );
}
