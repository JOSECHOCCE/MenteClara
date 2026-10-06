"use client";

import React from "react";
import Link from "next/link";
import { Button, Card, Alert } from "@campusmente/ui";
import { useAuth } from "@/lib/auth-context";

export default function StudentDashboardPage() {
  const { user } = useAuth();

  return (
    <div className="flex flex-col gap-8">
      {/* Sección de Bienvenida */}
      <section
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-teal-50 border border-teal-200 rounded-2xl p-6"
        aria-labelledby="welcome-heading"
      >
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-teal-800 uppercase tracking-wider">
            Portal Estudiantil UNSCH
          </span>
          <h1
            id="welcome-heading"
            className="text-2xl sm:text-3xl font-extrabold text-teal-950 tracking-tight"
          >
            Hola, {user?.fullName || "Estudiante"} 👋
          </h1>
          <p className="text-sm text-teal-800 max-w-2xl">
            Este es tu espacio seguro para comprender tu bienestar emocional,
            obtener orientación preventiva y preparar tu acercamiento al servicio de psicología.
          </p>
        </div>

        <div>
          <Link href="/autoevaluacion">
            <Button variant="primary" className="shadow-sm font-semibold">
              Iniciar Autoevaluación
            </Button>
          </Link>
        </div>
      </section>

      {/* Alerta Ética y Soporte Inmediato en Crisis (ADR-003 / RNF-SEC-01) */}
      <section aria-label="Asistencia de emergencia y crisis">
        <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse" aria-hidden="true" />
              <h2 className="text-base font-bold text-rose-950">
                ¿Te encuentras en una crisis o necesitas apoyo urgente?
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-rose-800">
              CampusMente es una herramienta orientativa, no de urgencias médicas.
              Si estás en riesgo emocional, llama inmediatamente y de forma gratuita a la{" "}
              <strong>Línea 113 (Opción 5 - MINSA)</strong> o acude al centro de salud más cercano.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="tel:113"
              className="inline-flex items-center justify-center font-bold px-4 py-2.5 rounded-lg text-sm bg-rose-600 text-white hover:bg-rose-700 shadow focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 transition-colors"
              id="emergency-call-btn"
              aria-label="Llamar a Línea de crisis 113 opción 5"
            >
              📞 Llamar a Línea 113
            </a>
          </div>
        </div>
      </section>

      {/* Cuadrícula de Servicios y Módulos */}
      <section aria-labelledby="modules-heading">
        <h2 id="modules-heading" className="text-xl font-bold text-slate-900 mb-4">
          Servicios y Orientación Disponibles
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Módulo 1: Autoevaluación */}
          <Card
            title="Autoevaluación de Bienestar"
            footer={
              <Link href="/autoevaluacion" className="w-full block">
                <Button variant="outline" className="w-full text-xs">
                  Comenzar Cuestionario
                </Button>
              </Link>
            }
          >
            <p>
              Responde preguntas orientativas sobre estados de ánimo, estrés académico y calidad de descanso.
              Resultados confidenciales con pautas de psicoeducación.
            </p>
          </Card>

          {/* Módulo 2: Preparación Presencial */}
          <Card
            title="Preparar Visita al Consultorio"
            footer={
              <Link href="/recorrido" className="w-full block">
                <Button variant="outline" className="w-full text-xs">
                  Ver Guía de Atención
                </Button>
              </Link>
            }
          >
            <p>
              Aprende cómo es la primera sesión presencial, dónde se ubica la posta médica de la UNSCH
              y qué esperar de tu consulta con un profesional calificado.
            </p>
          </Card>

          {/* Módulo 3: Privacidad y Consentimiento */}
          <Card
            title="Consentimientos y Privacidad"
            footer={
              <Link href="/privacidad" className="w-full block">
                <Button variant="outline" className="w-full text-xs">
                  Gestionar Consentimiento
                </Button>
              </Link>
            }
          >
            <p>
              Revisa los términos del consentimiento informado aceptados y ejerce tus derechos de
              autodeterminación informativa conforme a la Ley de Protección de Datos Personales.
            </p>
          </Card>
        </div>
      </section>

      {/* Recordatorio Ético de Alcance */}
      <section aria-label="Alcance ético del sistema">
        <Alert variant="info" title="Compromiso ético con la comunidad sanmarquina y huamanguina">
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            CampusMente respeta tu privacidad: tus respuestas evaluativas se encuentran protegidas
            y no pueden ser consultadas por personal administrativo, docentes ni terceras personas ajenas al servicio clínico.
          </p>
        </Alert>
      </section>
    </div>
  );
}
