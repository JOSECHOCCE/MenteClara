"use client";

import React from "react";
import Link from "next/link";
import { Button, Card, Alert } from "@campusmente/ui";
import { useAuth } from "@/lib/auth-context";

export default function PsychologistDashboardPage() {
  const { user } = useAuth();

  return (
    <div className="flex flex-col gap-8">
      {/* Sección de Bienvenida Profesional */}
      <section
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-blue-50 border border-blue-200 rounded-2xl p-6"
        aria-labelledby="psychologist-heading"
      >
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-blue-800 uppercase tracking-wider">
            Área de Psicología y Salud Mental — Bienestar Universitario UNSCH
          </span>
          <h1
            id="psychologist-heading"
            className="text-2xl sm:text-3xl font-extrabold text-blue-950 tracking-tight"
          >
            Bienvenido(a), Lic. {user?.fullName || "Profesional"} 🩺
          </h1>
          <p className="text-sm text-blue-900 max-w-2xl">
            Panel de gestión para profesionales de la salud mental. Supervisión
            de tamizajes, emisión de pases de atención presencial y registro de
            seguimiento confidencial.
          </p>
        </div>

        <div>
          <Link href="/pacientes">
            <Button
              variant="primary"
              className="bg-blue-700 hover:bg-blue-800 shadow-sm font-semibold"
            >
              Ver Bandeja de Casos
            </Button>
          </Link>
        </div>
      </section>

      {/* Banner Ético de Confidencialidad Médica */}
      <section aria-label="Confidencialidad y secreto profesional">
        <Alert
          variant="info"
          title="Secreto Profesional y Deontología Médica (Ley N° 30947)"
        >
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            Los datos clínicos, motivos de consulta y expedientes evaluativos
            son estrictamente confidenciales. Los administradores del sistema y
            el personal no clínico tienen denegado el acceso por arquitectura a
            cualquier información sensible tratada en este módulo.
          </p>
        </Alert>
      </section>

      {/* Módulos Clínicos */}
      <section aria-labelledby="clinical-modules-heading">
        <h2
          id="clinical-modules-heading"
          className="text-xl font-bold text-slate-900 mb-4"
        >
          Herramientas de Atención Profesional
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Módulo 1: Tamizajes y Pases */}
          <Card
            title="Pases y Derivaciones"
            footer={
              <Button variant="outline" className="w-full text-xs">
                Gestionar Pases QR
              </Button>
            }
          >
            <p>
              Revisa los pases de atención presencial generados por los
              estudiantes desde la autoevaluación y valida su código de
              identificación en ventanilla.
            </p>
          </Card>

          {/* Módulo 2: Casos de Atención Prioritaria */}
          <Card
            title="Alertas de Atención Oportuna"
            footer={
              <Button variant="outline" className="w-full text-xs">
                Revisar Prioridades
              </Button>
            }
          >
            <p>
              Visualiza alertas anonimizadas de estudiantes con indicadores de
              afectación severa.
            </p>
          </Card>

          {/* Módulo 3: Notas Confidenciales */}
          <Card
            title="Notas Clínicas Protegidas"
            footer={
              <Button variant="outline" className="w-full text-xs">
                Acceder a Registro Seguro
              </Button>
            }
          >
            <p>
              Registra impresiones diagnósticas presenciales, acuerdos
              terapéuticos y citas de control con cifrado de extremo a extremo
              en la base de datos institucional.
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
