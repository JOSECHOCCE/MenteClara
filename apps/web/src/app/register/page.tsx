"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authApi, ApiError } from "@/lib/api-client";
import { AuthFrame, AuthPanel, AuthHero } from "../_components/auth-layout";

const focusStyle =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#134E4A] focus-visible:ring-offset-2";
const inputStyle =
  "h-10 w-full rounded-lg border border-[#DCE4DF] bg-white px-3.5 text-[14px] text-[#172B2A] placeholder-[#586664]/60 transition-colors hover:border-[#B7C4BE] focus:border-[#134E4A] focus:outline-none focus:ring-1 focus:ring-[#134E4A] disabled:opacity-60";

export default function RegisterPage() {
  const router = useRouter();
  const controller = useRef<AbortController | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [googleAvailable, setGoogleAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    controller.current = abort;

    authApi
      .googleCapability(abort.signal)
      .then((cap) => {
        if (!abort.signal.aborted) setGoogleAvailable(cap.available === true);
      })
      .catch(() => {
        if (!abort.signal.aborted) setGoogleAvailable(false);
      });

    return () => abort.abort();
  }, []);

  // Analizador de fortaleza de contraseña
  const calculatePasswordStrength = (pwd: string) => {
    if (!pwd)
      return { score: 0, label: "Sin ingresar", color: "bg-neutral-200" };
    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (/[A-Z]/.test(pwd)) score += 1;
    if (/[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

    if (score === 1)
      return {
        score: 1,
        label: "Mínima (8+ caracteres)",
        color: "bg-rose-500",
      };
    if (score === 2)
      return {
        score: 2,
        label: "Media (agrega números y mayúsculas)",
        color: "bg-amber-500",
      };
    if (score === 3)
      return {
        score: 3,
        label: "Buena (agrega símbolos)",
        color: "bg-teal-600",
      };
    return { score: 4, label: "Alta seguridad", color: "bg-emerald-600" };
  };

  const strength = calculatePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    // Validaciones en cliente
    if (fullName.trim().length < 3) {
      setErrorMessage("El nombre completo debe tener al menos 3 caracteres.");
      return;
    }

    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Ingresa un correo electrónico válido.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    if (password.length > 128) {
      setErrorMessage("La contraseña no puede exceder 128 caracteres.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Las contraseñas no coinciden.");
      return;
    }

    setIsLoading(true);

    try {
      await authApi.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });

      setSuccessMessage(
        "¡Cuenta creada exitosamente! Redirigiendo al inicio de sesión...",
      );

      setTimeout(() => {
        router.push("/login");
      }, 1500);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.statusCode === 409) {
          setErrorMessage(
            "El correo electrónico ya se encuentra registrado. Intenta iniciar sesión.",
          );
        } else {
          setErrorMessage(err.message || "Error al procesar el registro.");
        }
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Error de conexión al registrar la cuenta.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthFrame>
      <AuthPanel label="Registro institucional CampusMente">
        <div className="my-auto w-full py-2">
          {/* Encabezado con escudo oficial UNSCH */}
          <header className="mb-7 flex items-center gap-3.5">
            <Image
              src="/unsch-escudo.png"
              alt="Escudo de la Universidad Nacional de San Cristóbal de Huamanga"
              width={58}
              height={78}
              priority
              className="h-12 w-auto shrink-0 object-contain"
            />
            <div className="flex flex-col">
              <span className="text-[14px] font-semibold tracking-tight text-[#172B2A]">
                CampusMente · UNSCH
              </span>
              <span className="text-[12px] text-[#586664] leading-relaxed">
                Dirección de Bienestar Universitario
              </span>
            </div>
          </header>

          <div className="mb-5">
            <h1 className="text-[26px] font-bold tracking-tight text-[#172B2A] leading-tight">
              Crear cuenta
            </h1>
            <p className="mt-1 text-[13.5px] text-[#586664]">
              Da el primer paso y únete a CampusMente.
            </p>
          </div>

          {/* Alertas accesibles de error / éxito */}
          {errorMessage && (
            <div
              role="alert"
              aria-live="polite"
              className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-[13px] text-rose-800"
            >
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-[13px] text-emerald-800"
            >
              {successMessage}
            </div>
          )}

          {/* Formulario de Registro */}
          <form
            id="signupForm"
            className="space-y-3.5"
            onSubmit={handleSubmit}
            noValidate
          >
            <div>
              <label
                htmlFor="fullName"
                className="mb-1.5 block text-[13px] font-medium text-[#172B2A]"
              >
                Nombre completo
              </label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                autoComplete="name"
                required
                placeholder="Ingresa tus nombres y apellidos"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={isLoading}
                className={inputStyle}
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-[13px] font-medium text-[#172B2A]"
              >
                Correo electrónico
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="tu.correo@ejemplo.com o @unsch.edu.pe"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                className={inputStyle}
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-[13px] font-medium text-[#172B2A]"
              >
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  className={`${inputStyle} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={isLoading}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  aria-pressed={showPassword}
                  className={`absolute right-0 top-0 flex h-10 w-11 items-center justify-center rounded-r-lg text-[#586664] hover:text-[#172B2A] ${focusStyle}`}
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
              {password && (
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="flex h-1.5 flex-1 gap-1 rounded bg-[#E5EAE7] p-0.5">
                    {[1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        className={`h-full flex-1 rounded-sm transition-all ${
                          level <= strength.score
                            ? strength.color
                            : "bg-transparent"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-[#586664]">
                    {strength.label}
                  </span>
                </div>
              )}
              <p className="mt-1 text-[11px] text-[#586664]">
                Mínimo 8 caracteres
              </p>
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="mb-1.5 block text-[13px] font-medium text-[#172B2A]"
              >
                Confirmar contraseña
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  placeholder="••••••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isLoading}
                  className={`${inputStyle} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  disabled={isLoading}
                  aria-label={
                    showConfirmPassword
                      ? "Ocultar confirmación de contraseña"
                      : "Mostrar confirmación de contraseña"
                  }
                  aria-pressed={showConfirmPassword}
                  className={`absolute right-0 top-0 flex h-10 w-11 items-center justify-center rounded-r-lg text-[#586664] hover:text-[#172B2A] ${focusStyle}`}
                >
                  <svg
                    aria-hidden="true"
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth="1.8"
                    stroke="currentColor"
                  >
                    {showConfirmPassword ? (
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
              id="submit-register-button"
              disabled={isLoading}
              className={`mt-2 h-10 w-full rounded-lg bg-[#134E4A] text-[15px] font-medium text-white shadow-sm hover:bg-[#0D3D3A] hover:shadow disabled:cursor-wait disabled:opacity-60 motion-safe:transition-all active:scale-[0.99] ${focusStyle}`}
            >
              {isLoading ? "Creando cuenta…" : "Crear cuenta"}
            </button>
          </form>

          {/* Separador institucional */}
          <div className="relative my-4" aria-hidden="true">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#DCE4DF]" />
            </div>
            <div className="relative flex justify-center text-[13px]">
              <span className="bg-[#FAFAF7] px-3 font-normal text-[#7F8E8B]">
                o regístrate con Google
              </span>
            </div>
          </div>

          {/* Registro institucional con Google, independiente del formulario */}
          <button
            type="button"
            disabled={googleAvailable !== true || isLoading}
            aria-disabled={googleAvailable !== true || isLoading}
            aria-label="Registrarse con Google"
            aria-describedby="google-availability"
            onClick={() => {
              if (googleAvailable === true && !isLoading) authApi.startGoogle();
            }}
            className={`flex h-10 w-full select-none items-center justify-center rounded-lg border border-[#DCE4DF] bg-white px-4 text-[#586664] hover:bg-neutral-50 active:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-80 motion-safe:transition-all ${focusStyle}`}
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
              <span className="text-[14px] font-medium text-[#172B2A]">
                Registrarse con Google
              </span>
            </span>
          </button>

          <p
            id="google-availability"
            role="status"
            className="mt-1.5 text-center text-[11px] text-[#586664]"
          >
            {googleAvailable === null
              ? "Verificando disponibilidad de Google…"
              : googleAvailable
                ? "Solo con tu correo institucional @unsch.edu.pe"
                : "El acceso con Google no está disponible. Puedes registrarte con tu correo y contraseña."}
          </p>

          <p className="mt-4 text-center text-[13px] text-[#586664]">
            ¿Ya tienes una cuenta?{" "}
            <Link
              href="/login"
              className={`rounded font-medium text-[#134E4A] hover:underline ${focusStyle}`}
            >
              Inicia sesión
            </Link>
          </p>
        </div>
      </AuthPanel>

      <AuthHero label="Vida universitaria conectada">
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
          <h2 className="text-3xl lg:text-[40px] font-bold leading-tight tracking-tight drop-shadow-sm">
            Un nuevo comienzo, acompañado.
          </h2>
          <p className="mt-3 text-sm lg:text-base font-normal text-white/90 tracking-wide drop-shadow-sm">
            Un espacio para cuidar de ti y vivir tu etapa universitaria con
            confianza.
          </p>
        </div>
      </AuthHero>
    </AuthFrame>
  );
}
