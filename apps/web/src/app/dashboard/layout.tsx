"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@campusmente/ui";
import { getUserPrimaryRole } from "@campusmente/contracts";
import { useAuth } from "@/lib/auth-context";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/login");
    }
  }, [user, isLoading, router]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  if (isLoading) {
    return (
      <div
        className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-50 min-h-screen"
        role="status"
        aria-live="polite"
      >
        <span
          className="animate-spin inline-block w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full mb-3"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-slate-600">
          Cargando sesión segura...
        </p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const roleLabels: Record<string, { label: string; badgeClass: string }> = {
    STUDENT: {
      label: "Estudiante",
      badgeClass: "bg-teal-100 text-teal-800 border-teal-300",
    },
    PSYCHOLOGIST: {
      label: "Psicólogo(a) Clínico",
      badgeClass: "bg-blue-100 text-blue-800 border-blue-300",
    },
    ADMIN: {
      label: "Administrador del Sistema",
      badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
    },
  };

  const primaryRole = getUserPrimaryRole(user);
  const currentRole = roleLabels[primaryRole] || {
    label: primaryRole,
    badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <header
        className="bg-white border-b border-slate-200 px-6 py-3 shadow-sm sticky top-0 z-20"
        id="dashboard-header"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2 group focus:outline-none focus:ring-2 focus:ring-teal-500 rounded-lg p-1"
              aria-label="Ir al inicio"
            >
              <div className="w-9 h-9 rounded-xl bg-teal-600 flex items-center justify-center text-white font-bold text-base shadow-sm">
                CM
              </div>
              <span className="font-bold text-slate-900 tracking-tight text-lg">
                CampusMente
              </span>
            </Link>

            <span
              className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${currentRole.badgeClass}`}
              aria-label={`Rol activo: ${currentRole.label}`}
            >
              {currentRole.label}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <span
                className="block text-sm font-semibold text-slate-900"
                id="user-fullname"
              >
                {user.fullName || user.email}
              </span>
              <span className="block text-xs text-slate-500 truncate max-w-[200px]">
                {user.email}
              </span>
            </div>

            <Button
              variant="outline"
              onClick={handleLogout}
              id="logout-button"
              className="text-xs px-3 py-1.5"
            >
              Cerrar Sesión
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className="flex-1 max-w-6xl w-full mx-auto p-6 flex flex-col gap-6"
        id="dashboard-main-content"
      >
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-500">
        CampusMente — Universidad Nacional de San Cristóbal de Huamanga (UNSCH).
        Todos los derechos reservados.
      </footer>
    </div>
  );
}
