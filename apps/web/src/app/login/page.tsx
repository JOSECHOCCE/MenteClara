"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Alert } from "@campusmente/ui";
import {
  getUserPrimaryRole,
  type AuthenticatedUser,
} from "@campusmente/contracts";
import { useAuth } from "@/lib/auth-context";
import { ApiError, authApi, type GoogleLinkStatus } from "@/lib/api-client";
import { AuthFrame, AuthPanel, AuthHero } from "../_components/auth-layout";

const focusStyle =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";
const inputStyle =
  "h-12 w-full rounded-lg border border-[#DCE4DF] bg-white px-3.5 text-[15px] text-[#172B2A] shadow-sm placeholder:text-[#9DA9A6] focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#134E4A] disabled:opacity-60 motion-safe:transition-[border-color,box-shadow]";

export default function LoginPage() {
  const router = useRouter();
  const { login, refreshUser } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuspended, setIsSuspended] = useState(false);

  const [googleAvailable, setGoogleAvailable] = useState<boolean | null>(null);
  const [linkStatus, setLinkStatus] = useState<GoogleLinkStatus | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [confirmationPassword, setConfirmationPassword] = useState("");
  const [isConfirming, setIsConfirming] = useState(false);
  const [sessionUser, setSessionUser] = useState<AuthenticatedUser | null>(
    null,
  );
  const controller = useRef<AbortController | null>(null);
  const initialStatus = useRef<Promise<GoogleLinkStatus | null>>(
    Promise.resolve(null),
  );
  const pendingRequested = useRef(false);
  const confirmationInput = useRef<HTMLInputElement>(null);
  const linkError =
    "No se pudo vincular Google. Verifica tu contraseña o inicia nuevamente el acceso con Google.";

  const redirectUser = (user: AuthenticatedUser) => {
    const role = getUserPrimaryRole(user);
    router.push(
      role === "ADMIN"
        ? "/dashboard/admin"
        : role === "PSYCHOLOGIST"
          ? "/dashboard/psychologist"
          : "/dashboard/student",
    );
  };

  useEffect(() => {
    const abort = new AbortController();
    controller.current = abort;
    const callback = new URLSearchParams(window.location.search).get("google");
    pendingRequested.current = callback === "link-required";
    if (callback === "error") {
      setGoogleError(
        "No se pudo completar el acceso con Google. Intenta nuevamente o ingresa con tu contraseña.",
      );
    }
    void authApi
      .googleCapability(abort.signal)
      .then((result) => {
        if (!abort.signal.aborted)
          setGoogleAvailable(result.available === true);
      })
      .catch(() => {
        if (!abort.signal.aborted) setGoogleAvailable(false);
      });
    initialStatus.current = authApi
      .googleLinkStatus(abort.signal)
      .then((status) => {
        if (!abort.signal.aborted) {
          setLinkStatus(status);
          if (pendingRequested.current && status.available !== true)
            setGoogleError(linkError);
        }
        return status;
      })
      .catch(() => {
        if (!abort.signal.aborted && pendingRequested.current)
          setGoogleError(linkError);
        return null;
      });
    return () => abort.abort();
  }, []);

  const ready =
    linkStatus?.available === true &&
    linkStatus.ready === true &&
    linkStatus.needsLogin === false;
  useEffect(() => {
    // Readiness may arrive during login; focus only after the field is enabled.
    if (ready && !isLoading && !isConfirming)
      confirmationInput.current?.focus();
  }, [ready, isLoading, isConfirming]);

  const handleConfirm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isConfirming || !ready) return;
    setGoogleError(null);
    if (!confirmationPassword) {
      setGoogleError(
        "Ingresa nuevamente tu contraseña para confirmar la vinculación.",
      );
      confirmationInput.current?.focus();
      return;
    }
    setIsConfirming(true);
    const signal = controller.current!.signal;
    try {
      await authApi.confirmGoogleLink(confirmationPassword, signal);
      if (signal.aborted) return;
      setConfirmationPassword("");
      setLinkStatus(null);
      const user = await refreshUser();
      if (signal.aborted) return;
      if (!user) throw new Error("Session unavailable");
      redirectUser(user);
    } catch {
      if (!signal.aborted) {
        setConfirmationPassword("");
        setGoogleError(linkError);
        try {
          const status = await authApi.googleLinkStatus(signal);
          if (!signal.aborted) setLinkStatus(status);
        } catch {
          if (!signal.aborted) setLinkStatus(null);
        }
      }
    } finally {
      if (!signal.aborted) setIsConfirming(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isConfirming) return;
    setErrorMessage(null);
    setIsSuspended(false);

    if (!email.trim() || !password) {
      setErrorMessage("Por favor, ingresa tu correo electrónico y contraseña.");
      return;
    }

    setIsLoading(true);

    try {
      const user = await login({ email: email.trim(), password });
      const signal = controller.current!.signal;
      if (signal.aborted) return;
      setSessionUser(user);
      const pending = await initialStatus.current;
      if (signal.aborted) return;
      if (
        pendingRequested.current ||
        pending?.available === true ||
        linkStatus?.available === true
      ) {
        setPassword("");
        setConfirmationPassword("");
        try {
          const status = await authApi.googleLinkStatus(signal);
          if (signal.aborted) return;
          setLinkStatus(status);
          setGoogleError(
            status.available === true && status.ready === true
              ? null
              : linkError,
          );
        } catch {
          if (!signal.aborted) {
            setLinkStatus(null);
            setGoogleError(linkError);
          }
        }
        return;
      }
      redirectUser(user);
    } catch (err: unknown) {
      if (controller.current?.signal.aborted) return;
      if (err instanceof ApiError) {
        if (err.statusCode === 403) {
          setIsSuspended(true);
          setErrorMessage(
            "Tu cuenta se encuentra suspendida. Contacta a la Dirección de Bienestar Universitario.",
          );
        } else if (err.statusCode === 401) {
          setErrorMessage("Correo electrónico o contraseña incorrectos");
        } else {
          setErrorMessage(err.message || "Error al iniciar sesión.");
        }
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Error de conexión con el servidor.");
      }
    } finally {
      if (!controller.current?.signal.aborted) setIsLoading(false);
    }
  };

  return (
    <AuthFrame>
      <AuthPanel label="Acceso al portal">
        <div className="my-auto">
          <header className="mb-8 flex items-center gap-3.5">
            <Image
              src="/unsch-escudo.png"
              alt="Escudo de la Universidad Nacional de San Cristóbal de Huamanga"
              width={58}
              height={78}
              priority
              className="h-[78px] w-[58px] shrink-0 object-contain"
            />
            <div className="flex flex-col justify-center">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[23px] font-semibold leading-tight tracking-[-0.02em]">
                  CampusMente
                </span>
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#586664]">
                  UNSCH
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px] font-normal leading-snug text-[#586664]">
                Dirección de Bienestar Universitario
              </p>
            </div>
          </header>

          <div className="mb-7">
            <h1
              id="login-heading"
              className="text-[30px] font-semibold leading-tight tracking-[-0.025em]"
            >
              Acceso institucional
            </h1>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#586664]">
              Ingresa con tu correo y contraseña.
            </p>
          </div>

          {errorMessage && (
            <div
              id="login-error"
              role={isSuspended ? undefined : "alert"}
              className="mb-4"
            >
              <Alert
                variant={isSuspended ? "crisis" : "warning"}
                title={
                  isSuspended ? "Acceso Restringido" : "Credenciales no válidas"
                }
              >
                <p>{errorMessage}</p>
              </Alert>
            </div>
          )}

          {googleError && (
            <div id="google-error" role="alert" className="mb-4">
              <Alert variant="warning" title="Acceso con Google">
                <p>{googleError}</p>
              </Alert>
            </div>
          )}
          {linkStatus?.available === true && linkStatus.needsLogin === true && (
            <p role="status" className="mb-4 text-[13.5px] text-[#586664]">
              Ingresa con tu cuenta existente para confirmar la vinculación con
              Google.
            </p>
          )}
          {ready && (
            <form
              onSubmit={handleConfirm}
              aria-label="Vincular Google"
              aria-busy={isConfirming}
              aria-describedby={
                googleError
                  ? "google-error google-link-description"
                  : "google-link-description"
              }
              className="mb-6 space-y-4"
            >
              <p
                id="google-link-description"
                className="text-[13.5px] text-[#586664]"
              >
                Para vincular Google a tu cuenta, confirma explícitamente con tu
                contraseña. Solo se admite el dominio unsch.edu.pe.
              </p>
              <label
                htmlFor="link-password"
                className="block text-[13.5px] font-medium"
              >
                Confirma tu contraseña
              </label>
              <input
                ref={confirmationInput}
                id="link-password"
                type="password"
                autoComplete="current-password"
                maxLength={128}
                value={confirmationPassword}
                onChange={(event) =>
                  setConfirmationPassword(event.target.value)
                }
                disabled={isConfirming || isLoading}
                className={inputStyle}
              />
              <button
                type="submit"
                disabled={isConfirming || isLoading}
                className={`h-12 w-full rounded-lg bg-[#134E4A] text-[15px] font-medium text-white disabled:opacity-60 ${focusStyle}`}
              >
                {isConfirming
                  ? "Vinculando…"
                  : "Confirmar vinculación con Google"}
              </button>
            </form>
          )}
          {sessionUser && (
            <button
              type="button"
              disabled={isConfirming || isLoading}
              onClick={() => redirectUser(sessionUser)}
              className={`mb-4 rounded text-[13.5px] font-medium text-[#134E4A] hover:underline ${focusStyle}`}
            >
              Continuar sin vincular Google
            </button>
          )}

          <form
            onSubmit={handleSubmit}
            className="space-y-4"
            aria-labelledby="login-heading"
            aria-describedby={errorMessage ? "login-error" : undefined}
            aria-busy={isLoading || isConfirming}
            noValidate
          >
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-[13.5px] font-medium"
              >
                Correo electrónico
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
                placeholder="tu.usuario@unsch.edu.pe"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading || isConfirming}
                className={inputStyle}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="password" className="text-[13.5px] font-medium">
                  Contraseña
                </label>
                <Link
                  href="/forgot-password"
                  className={`rounded text-[13px] font-medium text-[#0D9488] hover:text-[#134E4A] hover:underline ${focusStyle}`}
                >
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading || isConfirming}
                  className={`${inputStyle} pr-12 tracking-widest focus:tracking-normal`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isLoading || isConfirming}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  aria-pressed={showPassword}
                  aria-controls="password"
                  className={`absolute right-0 top-0 flex h-12 w-11 items-center justify-center rounded-r-lg text-[#586664] hover:text-[#172B2A] disabled:opacity-60 ${focusStyle}`}
                >
                  <svg
                    aria-hidden="true"
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    {showPassword ? (
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"
                      />
                    ) : (
                      <>
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                        />
                      </>
                    )}
                  </svg>
                </button>
              </div>
            </div>

            <button
              type="submit"
              id="submit-login-button"
              disabled={isLoading || isConfirming}
              className={`mt-2 h-12 w-full rounded-lg bg-[#134E4A] text-[15px] font-medium text-white shadow-sm hover:bg-[#0D3D3A] hover:shadow disabled:cursor-wait disabled:opacity-60 motion-safe:transition-all active:scale-[0.99] ${focusStyle}`}
            >
              {isLoading ? "Ingresando…" : "Ingresar"}
            </button>
          </form>

          <div className="relative my-6" aria-hidden="true">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#DCE4DF]" />
            </div>
            <div className="relative flex justify-center text-[13px]">
              <span className="bg-[#FAFAF7] px-3 font-normal text-[#7F8E8B]">
                o
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={
              googleAvailable !== true || isLoading || isConfirming || ready
            }
            aria-disabled={
              googleAvailable !== true || isLoading || isConfirming || ready
            }
            aria-label="Continuar con Google"
            aria-describedby="google-availability"
            onClick={() => {
              if (
                googleAvailable === true &&
                !isLoading &&
                !isConfirming &&
                !ready
              )
                authApi.startGoogle();
            }}
            className={`flex h-12 w-full select-none items-center justify-between rounded-lg border border-[#DCE4DF] bg-white px-4 text-[#586664] disabled:cursor-not-allowed disabled:opacity-80 ${focusStyle}`}
          >
            <span className="flex items-center gap-3">
              <svg
                aria-hidden="true"
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
              >
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span className="text-[14px] font-medium">
                Continuar con Google
              </span>
            </span>
          </button>

          <p
            id="google-availability"
            role="status"
            className="mt-2 text-[12px] text-[#586664]"
          >
            {googleAvailable === null
              ? "Verificando disponibilidad de Google…"
              : googleAvailable
                ? "Google: solo correo unsch.edu.pe."
                : "El acceso con Google no está disponible. Puedes ingresar con tu contraseña."}
          </p>

          <p className="mt-6 text-center text-[13.5px] text-[#586664]">
            ¿Aún no tienes cuenta?{" "}
            <Link
              href="/register"
              className={`rounded font-medium text-[#134E4A] hover:underline ${focusStyle}`}
            >
              Crear cuenta
            </Link>
          </p>
        </div>

        <footer className="border-t border-[#DCE4DF] pt-6 text-[12px] text-[#7F8E8B]">
          <span>UNSCH · CampusMente</span>
        </footer>
      </AuthPanel>

      <AuthHero label="Vida universitaria conectada">
        <Image
          src="/login-campus.jpg"
          alt="Estudiantes en el claustro histórico de la universidad andina en Ayacucho"
          fill
          sizes="68vw"
          priority
          className="object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D2E2B]/85 via-[#0D2E2B]/35 to-transparent" />
        <div className="absolute bottom-0 left-0 z-10 max-w-2xl p-16 pb-16">
          <h2 className="mb-3 text-[38px] font-semibold leading-[1.18] tracking-[-0.03em] text-white drop-shadow-sm">
            Tu vida universitaria, conectada.
          </h2>
          <p className="text-[15px] font-normal tracking-[-0.01em] text-white/85 drop-shadow-sm">
            CampusMente · Universidad Nacional de San Cristóbal de Huamanga
          </p>
        </div>
      </AuthHero>
    </AuthFrame>
  );
}
