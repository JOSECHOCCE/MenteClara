import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import ForgotPasswordPage from "./page";
import { authApi, ApiError } from "@/lib/api-client";

// Mock de authApi
vi.mock("@/lib/api-client", async () => {
  const actual = await vi.importActual<any>("@/lib/api-client");
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      forgotPassword: vi.fn(),
    },
  };
});

describe("ForgotPasswordPage (CM-IDN-008 / RF-AUTH-04/CA-01, HU-AUTH-03/CA-01)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza título, input de correo institucional, botón de envío y enlace de retorno", () => {
    render(<ForgotPasswordPage />);

    expect(screen.getByRole("heading", { name: /recuperar contraseña/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/correo electrónico institucional/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /enviar enlace de recuperación/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /volver al inicio de sesión/i })).toBeInTheDocument();
    expect(screen.getByText(/línea 113 opción 5/i)).toBeInTheDocument();
  });

  it("valida correo vacío en el cliente sin disparar petición", async () => {
    render(<ForgotPasswordPage />);

    const submitBtn = screen.getByRole("button", { name: /enviar enlace de recuperación/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/por favor, ingresa tu correo electrónico institucional/i),
    ).toBeInTheDocument();
    expect(authApi.forgotPassword).not.toHaveBeenCalled();
  });

  it("valida formato sintáctico de correo inválido", async () => {
    render(<ForgotPasswordPage />);

    const emailInput = screen.getByLabelText(/correo electrónico institucional/i);
    fireEvent.change(emailInput, { target: { value: "correo-invalido" } });

    const submitBtn = screen.getByRole("button", { name: /enviar enlace de recuperación/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/por favor, ingresa un correo electrónico válido/i),
    ).toBeInTheDocument();
    expect(authApi.forgotPassword).not.toHaveBeenCalled();
  });

  it("envío exitoso muestra notificación uniforme anti-enumeración de cuentas (RF-AUTH-04/CA-01, HU-AUTH-03/CA-01)", async () => {
    vi.mocked(authApi.forgotPassword).mockResolvedValueOnce({
      success: true,
      message:
        "Si la cuenta existe y está activa, recibirás un correo electrónico con instrucciones.",
    });

    render(<ForgotPasswordPage />);

    const emailInput = screen.getByLabelText(/correo electrónico institucional/i);
    fireEvent.change(emailInput, { target: { value: "estudiante@unsch.edu.pe" } });

    const submitBtn = screen.getByRole("button", { name: /enviar enlace de recuperación/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByRole("heading", { name: /solicitud enviada correctamente/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/si la cuenta existe y está activa, recibirás un correo/i),
    ).toBeInTheDocument();
    expect(authApi.forgotPassword).toHaveBeenCalledWith({ email: "estudiante@unsch.edu.pe" });
  });

  it("muestra alerta ante fallo del servidor o red", async () => {
    vi.mocked(authApi.forgotPassword).mockRejectedValueOnce(
      new ApiError("Servicio temporalmente no disponible", 503),
    );

    render(<ForgotPasswordPage />);

    const emailInput = screen.getByLabelText(/correo electrónico institucional/i);
    fireEvent.change(emailInput, { target: { value: "estudiante@unsch.edu.pe" } });

    const submitBtn = screen.getByRole("button", { name: /enviar enlace de recuperación/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText(/servicio temporalmente no disponible/i)).toBeInTheDocument();
  });
});
