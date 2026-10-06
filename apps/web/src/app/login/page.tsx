"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Input, Alert, Card } from "@campusmente/ui";
import { getUserPrimaryRole } from "@campusmente/contracts";
import { useAuth } from "@/lib/auth-context";
import { ApiError } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    <div className="flex-1 flex flex-col items-center justify-center p-6 bg-slate-50">
      <div className="w-full max-w-md flex flex-col gap-6">
        {/* Cabecera institucional */}
        <div className="text-center flex flex-col items-center gap-2">
          <Link
            href="/"
            className="flex items-center gap-2 group mb-1 focus:outline-none focus:ring-2 focus:ring-teal-500 rounded-lg p-1"
            aria-label="Ir a la página principal de CampusMente"
          >
            <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center text-white font-bold text-lg shadow-sm group-hover:bg-teal-700 transition-colors">
              CM
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900 group-hover:text-teal-700 transition-colors">
              CampusMente
            </span>
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight" id="login-heading">
            Iniciar Sesión
          </h1>
          <p className="text-sm text-slate-600">
            Ingresa con tu cuenta para acceder a la plataforma de orientación universitaria.
          </p>
        </div>

        {/* Alerta de error */}
        {errorMessage && (
          <div role="alert" aria-live="assertive">
            <Alert
              variant={isSuspended ? "crisis" : "warning"}
              title={isSuspended ? "Acceso Restringido" : "Credenciales no válidas"}
            >
              <p>{errorMessage}</p>
            </Alert>
          </div>
        )}

        {/* Formulario dentro de Card */}
        <Card>
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
            aria-labelledby="login-heading"
            noValidate
          >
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
            />

            <Input
              id="password"
              label="Contraseña"
              type="password"
              autoComplete="current-password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
            />

            <div className="flex items-center justify-end text-xs">
              <Link
                href="/recuperar-password"
                className="text-teal-700 hover:text-teal-800 hover:underline font-medium focus:outline-none focus:ring-2 focus:ring-teal-500 rounded"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full mt-2"
              isLoading={isLoading}
              id="submit-login-button"
            >
              Entrar a la Plataforma
            </Button>
          </form>
        </Card>

        {/* Pie de navegación */}
        <div className="text-center text-sm text-slate-600">
          ¿Aún no tienes una cuenta institucional?{" "}
          <Link
            href="/register"
            className="text-teal-700 hover:text-teal-800 font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-teal-500 rounded"
          >
            Crear cuenta aquí
          </Link>
        </div>

        {/* Alerta Ética de Límites y Crisis */}
        <div className="mt-2 text-center text-xs text-slate-500">
          CampusMente garantiza la confidencialidad de tus datos de acuerdo a la Ley N° 29733.
          Si te encuentras en una emergencia emocional, llama gratis a la{" "}
          <span className="font-semibold text-rose-700">Línea 113 opción 5</span>.
        </div>
      </div>
    </div>
  );
}
