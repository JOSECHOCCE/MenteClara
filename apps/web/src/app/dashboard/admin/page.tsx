"use client";

import React from "react";
import Link from "next/link";
import { Button, Card, Alert } from "@campusmente/ui";
import { useAuth } from "@/lib/auth-context";

export default function AdminDashboardPage() {
  const { user } = useAuth();

  return (
    <div className="flex flex-col gap-8">
      {/* Sección de Bienvenida Administrativa */}
      <section
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-amber-50 border border-amber-200 rounded-2xl p-6"
        aria-labelledby="admin-heading"
      >
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-amber-800 uppercase tracking-wider">
            Consola de Administración y Seguridad — CampusMente UNSCH
          </span>
          <h1
            id="admin-heading"
            className="text-2xl sm:text-3xl font-extrabold text-amber-950 tracking-tight"
          >
            Administración del Sistema: {user?.fullName || "Administrador"} 🛡️
          </h1>
          <p className="text-sm text-amber-900 max-w-2xl">
            Gestión de infraestructura, cuentas institucionales, cuotas de rate
            limiting y trazabilidad inmutable de eventos de auditoría.
          </p>
        </div>

        <div>
          <Link href="/admin/usuarios">
            <Button
              variant="primary"
              className="bg-amber-700 hover:bg-amber-800 shadow-sm font-semibold"
            >
              Gestionar Usuarios
            </Button>
          </Link>
        </div>
      </section>

      {/* BANNER CRÍTICO DE SEGURIDAD Y AISLAMIENTO CLÍNICO (RNF-SEC-01 / CM-SEC-001) */}
      <section aria-label="Aislamiento ético y clínico">
        <Alert
          variant="warning"
          title="Aislamiento Clínico Garantizado por Arquitectura (RNF-SEC-01 / CM-SEC-001)"
        >
          <div className="text-xs sm:text-sm text-slate-800 space-y-1">
            <p>
              <strong>
                Por principio ético y diseño de seguridad de CampusMente:
              </strong>{" "}
              el rol de Administrador no posee facultades ni acceso a respuestas
              de autoevaluación, diagnósticos, notas clínicas ni datos sensibles
              de salud mental de la comunidad universitaria.
            </p>
            <p className="text-slate-600">
              Cualquier intento de acceso a rutas o tablas clínicas por parte de
              cuentas de TI es bloqueado de inmediato mediante{" "}
              <code>ClinicalPrivacyGuard</code> y registrado como evento de
              seguridad inmutable.
            </p>
          </div>
        </Alert>
      </section>

      {/* Módulos de Gestión de Infraestructura */}
      <section aria-labelledby="admin-modules-heading">
        <h2
          id="admin-modules-heading"
          className="text-xl font-bold text-slate-900 mb-4"
        >
          Operaciones de Plataforma y Seguridad
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Módulo 1: Gestión de Identidades */}
          <Card
            title="Usuarios y Estados"
            footer={
              <Button variant="outline" className="w-full text-xs">
                Administrar Cuentas
              </Button>
            }
          >
            <p>
              Revisa los usuarios registrados, asigna roles de psicólogo o
              administrador, y suspende cuentas ante infracciones de seguridad
              respetando el principio de mínimo privilegio.
            </p>
          </Card>

          {/* Módulo 2: Registro de Auditoría Inmutable */}
          <Card
            title="Auditoría de Seguridad"
            footer={
              <Button variant="outline" className="w-full text-xs">
                Ver Logs de Auditoría
              </Button>
            }
          >
            <p>
              Inspecciona eventos append-only de autenticación (logins, fallos
              de credenciales con hash de IP, cierres de sesión) y
              modificaciones de configuración de sistema.
            </p>
          </Card>

          {/* Módulo 3: Parámetros del Sistema y Rate Limit */}
          <Card
            title="Límites y Parámetros"
            footer={
              <Button variant="outline" className="w-full text-xs">
                Configurar Parámetros
              </Button>
            }
          >
            <p>
              Monitorea el consumo de cuotas de peticiones, configura ventanas
              de tiempo y verifica el estado de conectividad con la base de
              datos PostgreSQL y proveedores externos.
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
