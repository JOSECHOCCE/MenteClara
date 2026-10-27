import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import React from "react";
import ResetPasswordPage from "./page";
import { authApi, ApiError } from "@/lib/api-client";

let mockTokenParam: string | null = "token-valido-123";
vi.mock("next/navigation", () => ({
  useSearchParams: () => ({
    get: (key: string) => (key === "token" ? mockTokenParam : null),
  }),
}));

vi.mock("@/lib/api-client", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/api-client")>(
      "@/lib/api-client",
    );
  return {
    ...actual,
    authApi: { ...actual.authApi, resetPassword: vi.fn() },
  };
});

function fillPasswords(
  password = "ContraseniaValida2026!",
  confirmation = password,
) {
  fireEvent.change(screen.getByLabelText(/^nueva contraseña/i), {
    target: { value: password },
  });
  fireEvent.change(screen.getByLabelText(/confirmar nueva contraseña/i), {
    target: { value: confirmation },
  });
}

function expectSharedFrame() {
  const panel = screen.getByRole("region", {
    name: "Restablecimiento de contraseña CampusMente",
  });
  expect(screen.getByRole("main")).toHaveClass("h-dvh", "bg-[#FAFAF7]");
  expect(panel).toHaveClass(
    "lg:w-[32%]",
    "lg:min-w-[390px]",
    "lg:max-w-[480px]",
    "px-10",
    "py-8",
    "overflow-y-auto",
  );
  expect(panel.firstElementChild).toHaveClass("flex-1", "justify-center");
  expect(panel.firstElementChild?.firstElementChild).toHaveClass("my-auto");
  expect(
    screen.getByRole("region", { name: "Acompañamiento universitario" }),
  ).toHaveClass("hidden", "lg:block");
  expect(screen.getByText(/Ley N.° 29733/)).toBeInTheDocument();
  expect(
    screen.queryByText(/línea 113|emergencia emocional/i),
  ).not.toBeInTheDocument();
  expect(document.querySelector('a[href^="tel:"]')).toBeNull();
  expect(screen.queryByText("token-valido-123")).not.toBeInTheDocument();
}

function expectRecoveryLinks() {
  expect(
    screen.getByRole("link", { name: /solicitar un nuevo enlace/i }),
  ).toHaveAttribute("href", "/forgot-password");
  expect(
    screen.getByRole("link", { name: /volver al inicio de sesión/i }),
  ).toHaveAttribute("href", "/login");
}

describe("ResetPasswordPage (CM-IDN-008 / RF-AUTH-04, HU-AUTH-03/CA-02)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockTokenParam = "token-valido-123";
  });

  it("shows recovery navigation and the shared frame without a token", () => {
    mockTokenParam = null;
    render(<ResetPasswordPage />);
    expect(
      screen.getByRole("heading", {
        name: /enlace de restablecimiento incompleto/i,
      }),
    ).toBeInTheDocument();
    expectRecoveryLinks();
    expectSharedFrame();
    expect(
      screen.queryByLabelText(/^nueva contraseña/i),
    ).not.toBeInTheDocument();
    expect(authApi.resetPassword).not.toHaveBeenCalled();
  });

  it("renders the approved hierarchy, official local assets and centered geometry", () => {
    render(<ResetPasswordPage />);
    expect(
      screen.getByRole("heading", { name: /establecer nueva contraseña/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^nueva contraseña/i)).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    expect(
      screen.getByLabelText(/confirmar nueva contraseña/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /restablecer contraseña/i }),
    ).toBeDisabled();
    expect(screen.getByText(/de 8 a 128 caracteres/i)).toBeInTheDocument();
    expect(
      screen.getByText(/mayúsculas y minúsculas recomendadas/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enlace seguro de uso único · Válido por 15 minutos"),
    ).toBeInTheDocument();
    expect(screen.getByText("CampusMente · UNSCH")).toBeInTheDocument();
    expect(
      screen.getByText("Dirección de Bienestar Universitario"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Un paso más, para seguir." }),
    ).toBeInTheDocument();
    const crest = screen.getByRole("img", {
      name: /escudo de la universidad/i,
    });
    expect(crest.getAttribute("src")).toContain("unsch-escudo.png");
    expect(crest).toHaveAttribute("width", "42");
    expect(crest).toHaveAttribute("height", "56");
    expect(
      screen
        .getByRole("img", { name: /estudiantes universitarios/i })
        .getAttribute("src"),
    ).toContain("register-campus.jpg");
    expect(
      screen.getByRole("link", { name: /cancelar y volver/i }),
    ).toHaveAttribute("href", "/login");
    expectSharedFrame();
  });

  it("provides independently labeled, keyboard-focusable visibility controls", () => {
    render(<ResetPasswordPage />);
    const password = screen.getByLabelText(/^nueva contraseña/i);
    const confirmation = screen.getByLabelText(/confirmar nueva contraseña/i);
    const toggle = screen.getByRole("button", {
      name: "Mostrar nueva contraseña",
    });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(toggle).toHaveClass("h-11", "w-11", "focus-visible:ring-2");
    fireEvent.click(toggle);
    expect(password).toHaveAttribute("type", "text");
    expect(confirmation).toHaveAttribute("type", "password");
    expect(
      screen.getByRole("button", { name: "Ocultar nueva contraseña" }),
    ).toHaveAttribute("aria-pressed", "true");
    const confirmToggle = screen.getByRole("button", {
      name: "Mostrar confirmación de contraseña",
    });
    expect(confirmToggle).toHaveClass("h-11", "w-11", "focus-visible:ring-2");
    fireEvent.click(confirmToggle);
    expect(confirmation).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", {
        name: "Ocultar confirmación de contraseña",
      }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(toggle);
    expect(password).toHaveAttribute("type", "password");
    expect(confirmation).toHaveAttribute("type", "text");
  });

  it("blocks mismatches and retains accessible matching hints", () => {
    render(<ResetPasswordPage />);
    fillPasswords("ContraseniaValida2026!", "NoCoincide2026!");
    expect(
      screen.getByText(/las contraseñas no coinciden aún/i),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText(/confirmar nueva contraseña/i),
    ).toHaveAttribute("aria-invalid", "true");
    expect(
      screen.getByRole("button", { name: /restablecer contraseña/i }),
    ).toBeDisabled();
    fireEvent.submit(screen.getByRole("form"));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Las contraseñas ingresadas no coinciden.",
    );
    expect(authApi.resetPassword).not.toHaveBeenCalled();
  });

  it.each([0, 7, 129])(
    "rejects passwords of length %i without calling the API",
    (length) => {
      render(<ResetPasswordPage />);
      fillPasswords("a".repeat(length));
      expect(
        screen.getByRole("button", { name: /restablecer contraseña/i }),
      ).toBeDisabled();
      fireEvent.submit(screen.getByRole("form"));
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(authApi.resetPassword).not.toHaveBeenCalled();
    },
  );

  it.each([8, 128])(
    "accepts length %i with lowercase only and submits the actual token",
    async (length) => {
      vi.mocked(authApi.resetPassword).mockResolvedValueOnce({
        success: true,
        message: "Actualizada",
      });
      render(<ResetPasswordPage />);
      const password = "a".repeat(length);
      fillPasswords(password);
      const submit = screen.getByRole("button", {
        name: /restablecer contraseña/i,
      });
      expect(submit).not.toBeDisabled();
      fireEvent.click(submit);
      expect(
        await screen.findByRole("heading", { name: "Contraseña actualizada" }),
      ).toBeInTheDocument();
      expect(authApi.resetPassword).toHaveBeenCalledExactlyOnceWith({
        token: "token-valido-123",
        newPassword: password,
      });
      expect(
        screen.getByText(
          /todas las sesiones activas anteriores han sido cerradas automáticamente/i,
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: /^iniciar sesión$/i }),
      ).toHaveAttribute("href", "/login");
      expectSharedFrame();
    },
  );

  it.each([
    ["EXPIRED_RESET_TOKEN", "Este enlace ha expirado"],
    ["INVALID_RESET_TOKEN", "Este enlace no es válido o ya fue utilizado"],
  ])("handles %s inside the same shared frame", async (code, heading) => {
    vi.mocked(authApi.resetPassword).mockRejectedValueOnce(
      new ApiError("Enlace rechazado", 400, code),
    );
    render(<ResetPasswordPage />);
    fillPasswords();
    fireEvent.click(
      screen.getByRole("button", { name: /restablecer contraseña/i }),
    );
    expect(
      await screen.findByRole("heading", { name: heading }),
    ).toBeInTheDocument();
    expectRecoveryLinks();
    expectSharedFrame();
    expect(
      screen.queryByLabelText(/^nueva contraseña/i),
    ).not.toBeInTheDocument();
  });

  it("disables inputs and repeated requests while awaiting the real API", async () => {
    let resolveRequest!: (value: { success: boolean; message: string }) => void;
    vi.mocked(authApi.resetPassword).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    );
    render(<ResetPasswordPage />);
    fillPasswords();
    fireEvent.click(
      screen.getByRole("button", { name: /restablecer contraseña/i }),
    );
    const loadingButton = screen.getByRole("button", {
      name: "Restableciendo…",
    });
    expect(loadingButton).toBeDisabled();
    expect(loadingButton).toHaveAttribute("aria-busy", "true");
    expect(screen.getByLabelText(/^nueva contraseña/i)).toBeDisabled();
    expect(screen.getByLabelText(/confirmar nueva contraseña/i)).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Mostrar nueva contraseña" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", {
        name: "Mostrar confirmación de contraseña",
      }),
    ).toBeDisabled();
    fireEvent.submit(screen.getByRole("form"));
    expect(authApi.resetPassword).toHaveBeenCalledTimes(1);
    expectSharedFrame();
    await act(async () => {
      resolveRequest({ success: true, message: "Actualizada" });
    });
    expect(
      screen.getByRole("heading", { name: "Contraseña actualizada" }),
    ).toBeInTheDocument();
  });

  it.each([
    [
      new ApiError("Servicio no disponible", 503, "UNAVAILABLE"),
      "Servicio no disponible",
    ],
    [new Error("Sin conexión"), "Sin conexión"],
    [null, "Error de conexión con el servidor. Inténtalo nuevamente."],
  ])(
    "shows a recoverable request error and permits retry (%s)",
    async (error, message) => {
      vi.mocked(authApi.resetPassword)
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce({ success: true, message: "Actualizada" });
      render(<ResetPasswordPage />);
      fillPasswords();
      fireEvent.click(
        screen.getByRole("button", { name: /restablecer contraseña/i }),
      );
      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expectSharedFrame();
      const submit = screen.getByRole("button", {
        name: /restablecer contraseña/i,
      });
      expect(submit).not.toBeDisabled();
      fireEvent.click(submit);
      expect(
        await screen.findByRole("heading", { name: "Contraseña actualizada" }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    },
  );
});
