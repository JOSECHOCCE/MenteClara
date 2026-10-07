"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Input, Alert } from "@campusmente/ui";
import { getUserPrimaryRole } from "@campusmente/contracts";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuspended, setIsSuspended] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSuspended(false);

    if (!email.trim() || !password) {
      setErrorMessage("Por favor, ingresa tu correo electrónico y contraseña.");
      return;
    }

    setIsLoading(true);

    try {
      const user = await login({ email: email.trim(), password });
      const role = getUserPrimaryRole(user);

      // Redirección por rol (RF-AUTH-03)
      if (role === "ADMIN") {
        router.push("/dashboard/admin");
      } else if (role === "PSYCHOLOGIST") {
        router.push("/dashboard/psychologist");
      } else {
        router.push("/dashboard/student");
      }
    } catch (err: unknown) {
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
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-800 selection:bg-teal-200 selection:text-teal-900">
      {/* 1. Barra de Navegación Superior Institucional */}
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

      {/* 2. Viewport Principal Split-Screen (Prototipo Stitch Serene Andean Haven) */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
        {/* Luces ambientales de fondo */}
        <div className="absolute inset-0 pointer-events-none opacity-40">
          <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-teal-200/50 blur-3xl"></div>
          <div className="absolute top-1/2 -right-24 w-80 h-80 rounded-full bg-emerald-200/50 blur-3xl"></div>
          <div className="absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-slate-200/60 blur-3xl"></div>
        </div>

        <div className="relative w-full max-w-7xl mx-auto rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px] border border-slate-200/80 bg-white">
          {/* PANEL IZQUIERDO: Hero Showcase (Paleta Serene Andean Haven Oscura) */}
          <section className="lg:col-span-6 custom-mesh-bg text-white p-6 sm:p-10 lg:p-12 flex flex-col justify-between relative z-10 border-b lg:border-b-0 lg:border-r border-slate-700/40">
            <div>
              {/* Badge Institucional */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-teal-300/30 backdrop-blur-md mb-6">
                <span className="text-teal-300 text-xs font-semibold tracking-wide">
                  🏛️ Universidad Nacional de San Cristóbal de Huamanga • Plataforma Oficial de Salud Mental
                </span>
              </div>

              {/* Título Principal */}
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight leading-tight mb-4">
                Tu bienestar emocional en la UNSCH, guiado con empatía y confidencialidad.
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                Un espacio clínico universitario, deontológicamente seguro y empático. Respaldamos tu trayectoria académica brindando atención psicológica oportuna, preventiva e integral para estudiantes de todas las facultades.
              </p>

              {/* 3 Tarjetas de Confianza Clínica y Ética */}
              <div className="mt-8 space-y-3.5 max-w-lg">
                <div className="glass-card-dark rounded-xl p-3.5 sm:p-4 flex items-start space-x-3.5 transition-all hover:border-teal-400/50">
                  <div className="w-10 h-10 rounded-lg bg-teal-900/80 text-teal-300 flex items-center justify-center shrink-0 shadow-inner text-lg">
                    🔒
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm sm:text-base font-semibold text-white">
                      Privacidad Deontológica Estricta
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                      Cifrado E2E, estricto secreto profesional bajo la Ley N° 30947 de Salud Mental y resguardo ético de expedientes.
                    </p>
                  </div>
                </div>

                <div className="glass-card-dark rounded-xl p-3.5 sm:p-4 flex items-start space-x-3.5 transition-all hover:border-teal-400/50">
                  <div className="w-10 h-10 rounded-lg bg-emerald-900/80 text-emerald-300 flex items-center justify-center shrink-0 shadow-inner text-lg">
                    📋
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm sm:text-base font-semibold text-white">
                      Evaluaciones Clínicas Validadas
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                      Tamizaje inicial estandarizado PHQ-9 (depresión) y GAD-7 (ansiedad) con acompañamiento y monitoreo continuo.
                    </p>
                  </div>
                </div>

                <div className="glass-card-dark rounded-xl p-3.5 sm:p-4 flex items-start space-x-3.5 transition-all hover:border-teal-400/50">
                  <div className="w-10 h-10 rounded-lg bg-rose-950/80 text-rose-300 flex items-center justify-center shrink-0 shadow-inner text-lg">
                    🚨
                  </div>
                  <div className="flex-1">
                    <h3 className="text-sm sm:text-base font-semibold text-white">
                      Soporte Ético Permanente
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                      Articulación directa 24/7 y derivación prioritaria con el Centro de Asistencia Estudiantil y Línea 113 opción 5 MINSA.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Pie Institucional del Panel */}
            <div className="mt-8 pt-6 border-t border-slate-700/60 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
              <div className="flex items-center space-x-2">
                <span>🏛️ Vicerrectorado Académico • Bienestar Universitario UNSCH</span>
              </div>
              <div className="opacity-80">
                Ayacucho, Fundada 1677
              </div>
            </div>
          </section>

          {/* PANEL DERECHO: Formulario de Autenticación Interactivo */}
          <section className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-center bg-white">
            <div className="max-w-md mx-auto w-full">
              {/* Segmented Pill Tabs (Iniciar Sesión | Crear Cuenta) */}
              <div className="p-1 rounded-xl bg-slate-100 flex items-center mb-6 border border-slate-200">
                <button
                  type="button"
                  className="flex-1 py-2 px-3 rounded-lg text-sm font-semibold transition-all duration-150 bg-teal-700 text-white shadow-sm flex items-center justify-center gap-1.5"
                  aria-selected="true"
                >
                  <span>Iniciar Sesión</span>
                </button>
                <Link
                  href="/register"
                  className="flex-1 py-2 px-3 rounded-lg text-sm font-medium text-slate-600 hover:text-teal-700 transition-all duration-150 flex items-center justify-center gap-1.5 text-center"
                >
                  <span>Crear Cuenta</span>
                </Link>
              </div>

              {/* Encabezado del Formulario */}
              <div className="mb-4">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight" id="login-heading">
                  Iniciar Sesión
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Ingresa con tu cuenta para acceder a la plataforma de orientación universitaria.
                </p>
              </div>

              {/* Mensajes de Alerta */}
              {errorMessage && (
                <div role="alert" aria-live="assertive" className="mb-4">
                  <Alert
                    variant={isSuspended ? "crisis" : "warning"}
                    title={isSuspended ? "Acceso Restringido" : "Credenciales no válidas"}
                  >
                    <p>{errorMessage}</p>
                  </Alert>
                </div>
              )}

              {/* Formulario */}
              <form
                onSubmit={handleSubmit}
                className="space-y-4"
                aria-labelledby="login-heading"
                noValidate
              >
                <div>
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
                    helperText="Solo se admiten dominios activos de la UNSCH (@unsch.edu.pe)"
                  />
                </div>

                <div>
                  <div className="relative">
                    <Input
                      id="password"
                      label="Contraseña"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isLoading}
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
                  <div className="flex items-center justify-end text-xs mt-1.5">
                    <Link
                      href="/forgot-password"
                      className="text-teal-700 hover:text-teal-800 hover:underline font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 rounded"
                    >
                      ¿Olvidaste tu contraseña?
                    </Link>
                  </div>
                </div>

                {/* Callout de Seguridad Normativa */}
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start space-x-2.5">
                  <span className="text-teal-700 text-base shrink-0 mt-0.5">🛡️</span>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Aislamiento de credenciales activo según normativa universitaria de protección de datos personales (Ley N° 29733) y confidencialidad clínica.
                  </p>
                </div>

                {/* Botón Primario */}
                <Button
                  type="submit"
                  variant="primary"
                  className="w-full py-3 text-base font-semibold shadow-md hover:shadow-lg transition-all"
                  isLoading={isLoading}
                  id="submit-login-button"
                >
                  Entrar a la Plataforma
                </Button>
              </form>

              {/* Pie de navegación */}
              <div className="text-center text-sm text-slate-600 mt-6 pt-4 border-t border-slate-100">
                ¿Aún no tienes una cuenta institucional?{" "}
                <Link
                  href="/register"
                  className="text-teal-700 hover:text-teal-800 font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-teal-500 rounded"
                >
                  Crear cuenta aquí
                </Link>
              </div>

              {/* Alerta Ética de Límites y Crisis */}
              <div className="mt-4 text-center text-xs text-slate-500 leading-relaxed">
                CampusMente garantiza la confidencialidad de tus datos de acuerdo a la Ley N° 29733.
                Si te encuentras en una emergencia emocional, llama gratis a la{" "}
                <span className="font-semibold text-rose-700">Línea 113 opción 5</span>.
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
