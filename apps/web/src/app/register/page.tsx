"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Input, Alert, Card } from "@campusmente/ui";
import { authApi, ApiError } from "@/lib/api-client";

export default function RegisterPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight" id="register-heading">
            Crear Cuenta Institucional
          </h1>
          <p className="text-sm text-slate-600">
            Regístrate para acceder al acompañamiento y orientación psicológica estudiantil.
          </p>
        </div>

        {/* Alerta de éxito */}
        {successMessage && (
          <div role="status" aria-live="polite">
            <Alert variant="success" title="Registro Completado">
              <p>{successMessage}</p>
            </Alert>
          </div>
        )}

        {/* Alerta de error */}
        {errorMessage && (
          <div role="alert" aria-live="assertive">
            <Alert variant="warning" title="No se pudo completar el registro">
              <p>{errorMessage}</p>
            </Alert>
          </div>
        )}

        {/* Formulario en Card */}
        <Card>
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
            aria-labelledby="register-heading"
            noValidate
          >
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

            <Input
              id="password"
              label="Contraseña"
              type="password"
              autoComplete="new-password"
              required
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading || Boolean(successMessage)}
              helperText="Mínimo 8 caracteres seguros"
            />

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

            <Button
              type="submit"
              variant="primary"
              className="w-full mt-2"
              isLoading={isLoading}
              disabled={Boolean(successMessage)}
              id="submit-register-button"
            >
              Completar Registro
            </Button>
          </form>
        </Card>

        {/* Pie de navegación */}
        <div className="text-center text-sm text-slate-600">
          ¿Ya dispones de una cuenta activa?{" "}
          <Link
            href="/login"
            className="text-teal-700 hover:text-teal-800 font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-teal-500 rounded"
          >
            Inicia sesión aquí
          </Link>
        </div>

        {/* Términos y Privacidad */}
        <div className="text-center text-xs text-slate-500">
          Al registrarte, accedes como estudiante con rol protegido.
          Tus datos se encuentran salvaguardados bajo estrictos protocolos éticos y de confidencialidad universitaria.
        </div>
      </div>
    </div>
  );
}
