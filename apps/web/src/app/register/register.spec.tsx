import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import RegisterPage from "./page";
import { authApi, ApiError } from "@/lib/api-client";
import { UserRole, AccountStatus } from "@campusmente/contracts";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

describe("RegisterPage (CM-IDN-004 / RF-AUTH-01 / RNF-SEC-02)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza campos de nombre, correo, contraseñas y botón de registro", () => {
    render(<RegisterPage />);

    expect(screen.getByRole("heading", { name: /crear cuenta institucional/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/nombre completo/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/correo institucional o personal/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^contraseña/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirmar contraseña/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /completar registro/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /inicia sesión aquí/i })).toBeInTheDocument();
  });

  it("valida nombre con menos de 3 caracteres", async () => {
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: "Al" },
    });
    fireEvent.change(screen.getByLabelText(/correo institucional o personal/i), {
      target: { value: "valido@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: "Password123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /completar registro/i }));

    expect(
      await screen.findByText(/el nombre completo debe tener al menos 3 caracteres/i),
    ).toBeInTheDocument();
  });

  it("valida contraseña con menos de 8 caracteres", async () => {
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: "Estudiante Valido" },
    });
    fireEvent.change(screen.getByLabelText(/correo institucional o personal/i), {
      target: { value: "valido@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), {
      target: { value: "corta" },
    });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: "corta" },
    });

    fireEvent.click(screen.getByRole("button", { name: /completar registro/i }));

    expect(
      await screen.findByText(/la contraseña debe tener al menos 8 caracteres/i),
    ).toBeInTheDocument();
  });

  it("valida discrepancia entre contraseña y confirmación", async () => {
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: "Estudiante Valido" },
    });
    fireEvent.change(screen.getByLabelText(/correo institucional o personal/i), {
      target: { value: "valido@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: "PasswordDiferente!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /completar registro/i }));

    expect(
      await screen.findByText(/las contraseñas no coinciden/i),
    ).toBeInTheDocument();
  });

  it("muestra error accesible ante duplicado de correo HTTP 409", async () => {
    vi.spyOn(authApi, "register").mockRejectedValue(
      new ApiError("El correo electrónico ya se encuentra registrado.", 409, "USER_ALREADY_EXISTS"),
    );

    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: "Carlos Morales" },
    });
    fireEvent.change(screen.getByLabelText(/correo institucional o personal/i), {
      target: { value: "ya.existe@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: "Password123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /completar registro/i }));

    expect(
      await screen.findByText(/el correo electrónico ya se encuentra registrado\. intenta iniciar sesión/i),
    ).toBeInTheDocument();
  });

  it("muestra alerta de éxito ante registro completado", async () => {
    vi.spyOn(authApi, "register").mockResolvedValue({
      success: true,
      user: {
        id: "u-99",
        email: "nuevo@unsch.edu.pe",
        roles: [UserRole.STUDENT],
        status: AccountStatus.ACTIVE,
        fullName: "Nuevo Alumno",
      },
      message: "Usuario registrado con éxito",
    });

    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/nombre completo/i), {
      target: { value: "Nuevo Alumno" },
    });
    fireEvent.change(screen.getByLabelText(/correo institucional o personal/i), {
      target: { value: "nuevo@unsch.edu.pe" },
    });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), {
      target: { value: "Password123!" },
    });

    fireEvent.click(screen.getByRole("button", { name: /completar registro/i }));

    expect(
      await screen.findByText(/¡cuenta creada exitosamente! redirigiendo al inicio de sesión\.\.\./i),
    ).toBeInTheDocument();
  });
});
