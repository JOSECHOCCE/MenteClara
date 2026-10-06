import React from "react";
import Link from "next/link";
import { Button, Alert } from "@campusmente/ui";

export default function HomePage() {
  return (
    <div className="flex-1 flex flex-col justify-between">
      {/* Header institucional */}
      <header
        className="bg-white border-b border-slate-200 px-6 py-4 shadow-sm"
        id="main-header"
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
              CM
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-slate-900">
                CampusMente
              </span>
              <span className="block text-xs text-slate-500 font-medium">
                Universidad Nacional de San Cristóbal de Huamanga
              </span>
            </div>
          </div>
          <nav
            className="flex items-center gap-3"
            aria-label="Navegación principal"
          >
            <Link href="/login">
              <Button variant="outline" id="nav-login-btn">
                Iniciar Sesión
              </Button>
            </Link>
            <Link href="/register">
              <Button variant="primary" id="nav-register-btn">
                Crear Cuenta
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <main
        className="max-w-5xl mx-auto px-6 py-12 flex-1 flex flex-col gap-10"
        id="main-content"
      >
        <section
          className="text-center flex flex-col items-center gap-4 max-w-3xl mx-auto"
          aria-labelledby="hero-title"
        >
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-teal-100 text-teal-800 tracking-wide uppercase">
            Orientación y Detección Temprana Universitaria
          </span>
          <h1
            id="hero-title"
            className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight"
          >
            Un espacio seguro para entender cómo te sientes y preparar tu visita
          </h1>
          <p className="text-lg text-slate-600 leading-relaxed">
            Reconoce señales asociadas a estrés académico, ansiedad o desánimo.
            Obtén información clara y prepara tu primer acercamiento al servicio
            presencial de psicología de la UNSCH, a tu propio ritmo y con total
            privacidad.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 mt-2">
            <Button
              variant="primary"
              className="text-base px-6 py-3"
              id="hero-start-eval-btn"
            >
              Comenzar Autoevaluación Orientativa
            </Button>
            <Button
              variant="secondary"
              className="text-base px-6 py-3"
              id="hero-sim-btn"
            >
              Conocer el Recorrido Presencial
            </Button>
          </div>
        </section>

        {/* Alerta de Límites Clínicos y Ética */}
        <section aria-label="Límites del sistema">
          <Alert
            variant="info"
            title="CampusMente complementa, no reemplaza la atención presencial"
          >
            <p className="text-slate-700">
              Este sistema brinda{" "}
              <strong>orientación temprana y educativa</strong>. No realiza
              diagnósticos clínicos, no prescribe tratamientos ni reemplaza la
              consulta con un profesional de la salud mental. Si experimentas
              una situación de riesgo o emergencia, dispones de una ruta de
              ayuda inmediata.
            </p>
          </Alert>
        </section>

        {/* Pilares Fundacionales */}
        <section
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
          aria-labelledby="features-title"
        >
          <h2 id="features-title" className="sr-only">
            Pilares del sistema
          </h2>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-3">
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center text-xl font-bold">
              01
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              Autoevaluación Estructurada
            </h3>
            <p className="text-sm text-slate-600">
              Instrumentos validados (PHQ-9 y GAD-7) con cálculo local
              transparente y explicaciones claras sin diagnósticos
              estigmatizantes.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-xl font-bold">
              02
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              Simulador de Primera Visita
            </h3>
            <p className="text-sm text-slate-600">
              Reduce la incertidumbre recorriendo el flujo real de la
              universidad: encargado de citas, triaje en enfermería y atención
              psicológica.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-3">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center text-xl font-bold">
              03
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              Pase QR Voluntario
            </h3>
            <p className="text-sm text-slate-600">
              Tú decides qué temas o inquietudes compartir. Genera un pase
              cifrado y temporal con token aleatorio que solo tu psicólogo podrá
              consultar.
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer
        className="bg-white border-t border-slate-200 px-6 py-6 text-center text-xs text-slate-500"
        id="main-footer"
      >
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>
            © 2026 CampusMente — Universidad Nacional de San Cristóbal de
            Huamanga. Proyecto Académico.
          </p>
          <p className="text-slate-400">
            Datos sintéticos de demostración — No almacena información clínica
            sin consentimiento.
          </p>
        </div>
      </footer>
    </div>
  );
}
