"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Input, Alert } from "@campusmente/ui";
import { authApi, ApiError } from "@/lib/api-client";

export default function RegisterPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Analizador interactivo de fortaleza de contraseña
  const calculatePasswordStrength = (pwd: string) => {
    if (!pwd) return { score: 0, label: "Sin ingresar", color: "bg-slate-200" };
    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (/[A-Z]/.test(pwd)) score += 1;
    if (/[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

    if (score === 1) return { score: 1, label: "Débil (requiere al menos 8 caracteres)", color: "bg-rose-500" };
    if (score === 2) return { score: 2, label: "Media (agrega números y mayúsculas)", color: "bg-amber-500" };
    if (score === 3) return { score: 3, label: "Buena (agrega símbolos)", color: "bg-teal-500" };
    return { score: 4, label: "Excelente (alta seguridad)", color: "bg-emerald-600" };
  };

  const strength = calculatePasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-800 selection:bg-teal-200 selection:text-teal-900">
      {/* 1. Barra Superior Institucional */}
      <header className="w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Link
              href="/"
              className="flex items-center space-x-2.5 focus:outline-none focus:ring-2 focus:ring-teal-500 rounded-lg p-1"
              aria-label="Ir a la página principal de CampusMente"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 flex items-center justify-center text-white font-bold text-lg shadow-sm">
                CM
              </div>
              <div className="flex flex-col">
                <div className="flex items-center space-x-2">
                  <span className="text-lg font-bold tracking-tight text-slate-900">
                    CampusMente UNSCH
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    Oficial
                  </span>
                </div>
                <span className="text-xs text-slate-500 hidden sm:inline-block">
                  Dirección de Bienestar Universitario
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center space-x-3 sm:space-x-4">
            <a
              href="tel:113"
              className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white transition-all shadow-sm border border-rose-200 active:scale-95"
              aria-label="Línea de Crisis 113 opción 5 MINSA"
            >
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
              <span>Línea de Crisis 113</span>
            </a>
          </div>
        </div>
      </header>

      {/* 2. Split-Screen Hero y Formulario de Registro */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
        {/* Luces ambientales */}
        <div className="absolute inset-0 pointer-events-none opacity-40">
          <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-teal-200/50 blur-3xl"></div>
          <div className="absolute top-1/2 -right-24 w-80 h-80 rounded-full bg-emerald-200/50 blur-3xl"></div>
          <div className="absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-slate-200/60 blur-3xl"></div>
        </div>

        <div className="relative w-full max-w-7xl mx-auto rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px] border border-slate-200/80 bg-white">
          {/* PANEL IZQUIERDO: Hero Showcase */}
          <section className="lg:col-span-6 custom-mesh-bg text-white p-6 sm:p-10 lg:p-12 flex flex-col justify-between relative z-10 border-b lg:border-b-0 lg:border-r border-slate-700/40">
            <div>
              {/* Badge Institucional */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-teal-300/30 backdrop-blur-md mb-6">
                <span className="text-teal-300 text-xs font-semibold tracking-wide">
                  🏛️ Registro Estudiantil • Red de Salud Mental Universitaria UNSCH
                </span>
              </div>

              {/* Título Principal */}
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight leading-tight mb-4">
                Comienza tu camino hacia el equilibrio y bienestar emocional.
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                Al registrarte, obtienes acceso inmediato a autoevaluaciones científicas confidenciales, talleres preventivos y agendamiento prioritario con psicólogos clínicos de la universidad.
              </p>

              {/* Tarjetas de Beneficios y Confianza */}
              <div className="mt-8 space-y-3.5 max-w-lg">
                <div className="glass-card-dark rounded-xl p-3.5 sm:p-4 flex items-start space-x-3.5 transition-all hover:border-teal-400/50">
                  <div className="w-10 h-10 rounded-lg bg-teal-900/80 text-teal-300 flex items-center justify-center shrink-0 shadow-inner text-lg">
                    🛡️
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm sm:text-base font-semibold text-white">
                      Identidad Universitaria Protegida
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                      Rol estudiantil seguro por defecto con hashing de contraseñas de alta seguridad.
                    </p>
                  </div>
                </div>

                <div className="glass-card-dark rounded-xl p-3.5 sm:p-4 flex items-start space-x-3.5 transition-all hover:border-teal-400/50">
                  <div className="w-10 h-10 rounded-lg bg-emerald-900/80 text-emerald-300 flex items-center justify-center shrink-0 shadow-inner text-lg">
                    🧠
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm sm:text-base font-semibold text-white">
                      Tamizaje y Orientación Personalizada
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                      Evaluación inicial del bienestar con copiloto psicoeducativo preventivo.
                    </p>
                  </div>
                </div>

                <div className="glass-card-dark rounded-xl p-3.5 sm:p-4 flex items-start space-x-3.5 transition-all hover:border-teal-400/50">
                  <div className="w-10 h-10 rounded-lg bg-rose-950/80 text-rose-300 flex items-center justify-center shrink-0 shadow-inner text-lg">
                    ☎️
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm sm:text-base font-semibold text-white">
                      Atención Gratuita en Emergencias
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                      Derivación incondicional a la Línea 113 opción 5 MINSA en caso de desborde emocional.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Pie Institucional */}
            <div className="mt-8 pt-6 border-t border-slate-700/60 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
              <div>
                🏛️ Dirección de Bienestar Universitario • UNSCH
              </div>
              <div className="opacity-80">
                Garantía de Confidencialidad
              </div>
            </div>
          </section>

          {/* PANEL DERECHO: Formulario de Registro */}
          <section className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-center bg-white">
            <div className="max-w-md mx-auto w-full">
              {/* Segmented Pill Tabs */}
              <div className="p-1 rounded-xl bg-slate-100 flex items-center mb-6 border border-slate-200">
                <Link
                  href="/login"
                  className="flex-1 py-2 px-3 rounded-lg text-sm font-medium text-slate-600 hover:text-teal-700 transition-all duration-150 flex items-center justify-center gap-1.5 text-center"
                >
                  <span>Iniciar Sesión</span>
                </Link>
                <button
                  type="button"
                  className="flex-1 py-2 px-3 rounded-lg text-sm font-semibold transition-all duration-150 bg-teal-700 text-white shadow-sm flex items-center justify-center gap-1.5"
                  aria-selected="true"
                >
                  <span>Crear Cuenta</span>
                </button>
              </div>

              {/* Encabezado */}
              <div className="mb-4">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight" id="register-heading">
                  Crear Cuenta Institucional
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Regístrate para acceder al acompañamiento y orientación psicológica estudiantil.
                </p>
              </div>

              {/* Mensajes de Alerta */}
              {successMessage && (
                <div role="status" aria-live="polite" className="mb-4">
                  <Alert variant="success" title="Registro Completado">
                    <p>{successMessage}</p>
                  </Alert>
                </div>
              )}

              {errorMessage && (
                <div role="alert" aria-live="assertive" className="mb-4">
                  <Alert variant="warning" title="No se pudo completar el registro">
                    <p>{errorMessage}</p>
                  </Alert>
                </div>
              )}

              {/* Formulario */}
              <form
                onSubmit={handleSubmit}
                className="space-y-3.5"
                aria-labelledby="register-heading"
                noValidate
              >
                <div>
                  <Input
                    id="fullName"
                    label="Nombre Completo"
                    type="text"
                    autoComplete="name"
                    required
                    placeholder="Ej. Ana Morales Quispe"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={isLoading || Boolean(successMessage)}
                    helperText="Nombre con el que te dirigirás en la plataforma"
                  />
                </div>

                <div>
                  <Input
                    id="email"
                    label="Correo Institucional o Personal"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="ejemplo@unsch.edu.pe"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading || Boolean(successMessage)}
                    helperText="Se utilizará para confirmar tu acceso"
                  />
                </div>

                <div>
                  <div className="relative">
                    <Input
                      id="password"
                      label="Contraseña"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      placeholder="Mínimo 8 caracteres"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isLoading || Boolean(successMessage)}
                      helperText="Mínimo 8 caracteres seguros"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-9 text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
                      aria-label={showPassword ? "Ocultar clave" : "Mostrar clave"}
                    >
                      {showPassword ? "Ocultar" : "Mostrar"}
                    </button>
                  </div>

                  {/* Medidor visual de fortaleza de contraseña */}
                  {password.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">Seguridad:</span>
                        <span className="font-semibold text-slate-700">{strength.label}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 h-1.5 w-full">
                        <div className={`rounded-full transition-colors ${strength.score >= 1 ? strength.color : "bg-slate-200"}`}></div>
                        <div className={`rounded-full transition-colors ${strength.score >= 2 ? strength.color : "bg-slate-200"}`}></div>
                        <div className={`rounded-full transition-colors ${strength.score >= 3 ? strength.color : "bg-slate-200"}`}></div>
                        <div className={`rounded-full transition-colors ${strength.score >= 4 ? strength.color : "bg-slate-200"}`}></div>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <Input
                    id="confirmPassword"
                    label="Confirmar Contraseña"
                    type="password"
                    autoComplete="new-password"
                    required
                    placeholder="Repite tu contraseña"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={isLoading || Boolean(successMessage)}
                  />
                </div>

                {/* Nota de confidencialidad */}
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                  Al registrarte, accedes como estudiante con rol protegido.
                  Tus datos se encuentran salvaguardados bajo estrictos protocolos éticos y de confidencialidad universitaria.
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  className="w-full py-3 text-base font-semibold shadow-md hover:shadow-lg transition-all"
                  isLoading={isLoading}
                  disabled={Boolean(successMessage)}
                  id="submit-register-button"
                >
                  Completar Registro
                </Button>
              </form>

              {/* Pie de navegación */}
              <div className="text-center text-sm text-slate-600 mt-6 pt-4 border-t border-slate-100">
                ¿Ya dispones de una cuenta activa?{" "}
                <Link
                  href="/login"
                  className="text-teal-700 hover:text-teal-800 font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-teal-500 rounded"
                >
                  Inicia sesión aquí
                </Link>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* 3. Barra Inferior de Acceso Rápido por Rol */}
      <footer className="w-full bg-white border-t border-slate-200/80 py-3 px-4 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <span className="font-semibold text-slate-700">Accesos por Rol:</span>
            <Link href="/dashboard/student" className="hover:text-teal-700 hover:underline">
              🎓 Portal Estudiantil
            </Link>
            <span>•</span>
            <Link href="/dashboard/psychologist" className="hover:text-teal-700 hover:underline">
              🩺 Panel Clínico
            </Link>
            <span>•</span>
            <Link href="/dashboard/admin" className="hover:text-teal-700 hover:underline">
              🛡️ Administración TI
            </Link>
          </div>
          <div>
            CampusMente v2.0 • Orientación Psicológica UNSCH
          </div>
        </div>
      </footer>
    </div>
  );
}
