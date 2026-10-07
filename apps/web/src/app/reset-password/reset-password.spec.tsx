import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import ResetPasswordPage from "./page";
import { authApi, ApiError } from "@/lib/api-client";

// Mock de useSearchParams y useRouter de Next.js
let mockTokenParam: string | null = "token-valido-123";
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
  useSearchParams: () => ({
    get: (key: string) => (key === "token" ? mockTokenParam : null),
  }),
}));

vi.mock("@/lib/api-client", async () => {
  const actual = await vi.importActual<any>("@/lib/api-client");
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      resetPassword: vi.fn(),
    },
  };
});

describe("ResetPasswordPage (CM-IDN-008 / RF-AUTH-04, HU-AUTH-03/CA-02)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTokenParam = "token-valido-123";
  });

  it("sin token en la URL muestra aviso de enlace incompleto y botón para solicitar uno nuevo", () => {
    mockTokenParam = null;
    render(<ResetPasswordPage />);

    expect(
      screen.getByRole("heading", { name: /enlace de restablecimiento incompleto/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /solicitar un nuevo enlace/i })).toBeInTheDocument();
  });

  it("con token en la URL renderiza campos de nueva contraseña, confirmación y botón", () => {
    render(<ResetPasswordPage />);

    expect(screen.getByRole("heading", { name: /crear nueva contraseña/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/^nueva contraseña/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirmar nueva contraseña/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /restablecer contraseña/i })).toBeInTheDocument();
    expect(screen.getByText(/de 8 a 128 caracteres/i)).toBeInTheDocument();
  });

  it("muestra advertencia si las contraseñas no coinciden", () => {
    render(<ResetPasswordPage />);

    const newPwdInput = screen.getByLabelText(/^nueva contraseña/i);
    const confirmPwdInput = screen.getByLabelText(/confirmar nueva contraseña/i);

    fireEvent.change(newPwdInput, { target: { value: "ContraseniaValida2026!" } });
    fireEvent.change(confirmPwdInput, { target: { value: "NoCoincide2026!" } });

    expect(screen.getByText(/las contraseñas no coinciden aún/i)).toBeInTheDocument();
    const submitBtn = screen.getByRole("button", { name: /restablecer contraseña/i });
    expect(submitBtn).toBeDisabled();
  });

  it("flujo exitoso: envía token y contraseña, y muestra confirmación con botón al login", async () => {
    vi.mocked(authApi.resetPassword).mockResolvedValueOnce({
      success: true,
      message: "Tu contraseña ha sido restablecida exitosamente.",
    });

    render(<ResetPasswordPage />);

    const newPwdInput = screen.getByLabelText(/^nueva contraseña/i);
    const confirmPwdInput = screen.getByLabelText(/confirmar nueva contraseña/i);

    fireEvent.change(newPwdInput, { target: { value: "ContraseniaValida2026!" } });
    fireEvent.change(confirmPwdInput, { target: { value: "ContraseniaValida2026!" } });

    const submitBtn = screen.getByRole("button", { name: /restablecer contraseña/i });
    expect(submitBtn).not.toBeDisabled();
    fireEvent.click(submitBtn);

    expect(
      await screen.findByRole("heading", { name: /¡contraseña restablecida con éxito!/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /iniciar sesión ahora/i })).toBeInTheDocument();
    expect(authApi.resetPassword).toHaveBeenCalledWith({
      token: "token-valido-123",
      newPassword: "ContraseniaValida2026!",
    });
  });

  it("token expirado (EXPIRED_RESET_TOKEN) despliega estado amigable con botón para solicitar nuevo enlace (HU-AUTH-03/CA-02)", async () => {
    vi.mocked(authApi.resetPassword).mockRejectedValueOnce(
      new ApiError("El enlace ha expirado.", 400, "EXPIRED_RESET_TOKEN"),
    );

    render(<ResetPasswordPage />);

    const newPwdInput = screen.getByLabelText(/^nueva contraseña/i);
    const confirmPwdInput = screen.getByLabelText(/confirmar nueva contraseña/i);

    fireEvent.change(newPwdInput, { target: { value: "ContraseniaValida2026!" } });
    fireEvent.change(confirmPwdInput, { target: { value: "ContraseniaValida2026!" } });

    const submitBtn = screen.getByRole("button", { name: /restablecer contraseña/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByRole("heading", { name: /este enlace ha expirado/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /solicitar un nuevo enlace/i })).toBeInTheDocument();
  });

  it("token inválido (INVALID_RESET_TOKEN) despliega estado de error seguro (HU-AUTH-03/CA-02)", async () => {
    vi.mocked(authApi.resetPassword).mockRejectedValueOnce(
      new ApiError("El enlace ya fue utilizado o es inválido.", 400, "INVALID_RESET_TOKEN"),
    );

    render(<ResetPasswordPage />);

    const newPwdInput = screen.getByLabelText(/^nueva contraseña/i);
    const confirmPwdInput = screen.getByLabelText(/confirmar nueva contraseña/i);

    fireEvent.change(newPwdInput, { target: { value: "ContraseniaValida2026!" } });
    fireEvent.change(confirmPwdInput, { target: { value: "ContraseniaValida2026!" } });

    const submitBtn = screen.getByRole("button", { name: /restablecer contraseña/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByRole("heading", {
        name: /este enlace ya fue utilizado o no es válido/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /solicitar un nuevo enlace/i })).toBeInTheDocument();
  });
});
