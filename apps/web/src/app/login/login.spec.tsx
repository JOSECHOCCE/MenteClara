import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import LoginPage from "./page";
import * as authContext from "@/lib/auth-context";
import { UserRole, AccountStatus } from "@campusmente/contracts";
import { ApiError } from "@/lib/api-client";

// Mock de useRouter de Next.js
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

describe("LoginPage (CM-IDN-004 / RF-AUTH-03 / RNF-SEC-05)", () => {
  const mockLogin = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(authContext, "useAuth").mockReturnValue({
      user: null,
      isLoading: false,
      error: null,
      login: mockLogin,
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
    });
  });

  it("renderiza campos de correo, contraseña, botón de envío y enlaces institucionales", () => {
    render(<LoginPage />);

    expect(screen.getByRole("heading", { name: /iniciar sesión/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/correo electrónico institucional/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/contraseña/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /entrar a la plataforma/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /¿olvidaste tu contraseña\?/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /crear cuenta aquí/i })).toBeInTheDocument();
  });

  it("valida campos vacíos en el cliente y muestra mensaje de advertencia", async () => {
    render(<LoginPage />);

    const submitBtn = screen.getByRole("button", { name: /entrar a la plataforma/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/por favor, ingresa tu correo electrónico y contraseña/i),
    ).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it("muestra mensaje genérico anti-enumeración de cuentas ante HTTP 401", async () => {
    mockLogin.mockRejectedValue(
      new ApiError("Correo electrónico o contraseña incorrectos", 401, "INVALID_CREDENTIALS"),
    );

    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/correo electrónico institucional/i), {
      target: { value: "inexistente@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: "wrongpassword" },
    });

    fireEvent.click(screen.getByRole("button", { name: /entrar a la plataforma/i }));

    expect(
      await screen.findByText(/correo electrónico o contraseña incorrectos/i),
    ).toBeInTheDocument();
  });

  it("muestra alerta de cuenta suspendida ante HTTP 403", async () => {
    mockLogin.mockRejectedValue(
      new ApiError("Tu cuenta se encuentra suspendida.", 403, "ACCOUNT_SUSPENDED"),
    );

    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/correo electrónico institucional/i), {
      target: { value: "suspendido@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: "password123" },
    });

    fireEvent.click(screen.getByRole("button", { name: /entrar a la plataforma/i }));

    expect(
      await screen.findByText(/tu cuenta se encuentra suspendida\. contacta a la dirección de bienestar universitario/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/acceso restringido/i)).toBeInTheDocument();
  });

  it("redirige a /dashboard/student al iniciar sesión exitosa con rol STUDENT", async () => {
    mockLogin.mockResolvedValue({
      id: "u-1",
      email: "alumno@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.ACTIVE,
      fullName: "Carlos Quispe",
    });

    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/correo electrónico institucional/i), {
      target: { value: "alumno@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: "Password123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /entrar a la plataforma/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/dashboard/student");
    });
  });

  it("redirige a /dashboard/psychologist al iniciar sesión exitosa con rol PSYCHOLOGIST", async () => {
    mockLogin.mockResolvedValue({
      id: "u-2",
      email: "lic.psico@unsch.edu.pe",
      roles: [UserRole.PSYCHOLOGIST],
      status: AccountStatus.ACTIVE,
      fullName: "Lic. Rosa Pérez",
    });

    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/correo electrónico institucional/i), {
      target: { value: "lic.psico@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: "Password123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /entrar a la plataforma/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/dashboard/psychologist");
    });
  });

  it("redirige a /dashboard/admin al iniciar sesión exitosa con rol ADMIN", async () => {
    mockLogin.mockResolvedValue({
      id: "u-3",
      email: "admin.ti@unsch.edu.pe",
      roles: [UserRole.ADMIN],
      status: AccountStatus.ACTIVE,
      fullName: "Admin TI",
    });

    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/correo electrónico institucional/i), {
      target: { value: "admin.ti@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/contraseña/i), {
      target: { value: "Password123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /entrar a la plataforma/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/dashboard/admin");
    });
  });
});
