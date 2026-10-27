import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import React from "react";
import ForgotPasswordPage from "./page";
import { authApi, ApiError } from "@/lib/api-client";

vi.mock("@/lib/api-client", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/api-client")>(
      "@/lib/api-client",
    );
  return {
    ...actual,
    authApi: { ...actual.authApi, forgotPassword: vi.fn() },
  };
});

const genericMessage =
  "Si existe una cuenta activa asociada a ese correo, recibirás instrucciones para restablecer tu contraseña.";

const submitEmail = (email: string) => {
  fireEvent.change(screen.getByLabelText(/^correo electrónico$/i), {
    target: { value: email },
  });
  fireEvent.click(
    screen.getByRole("button", { name: /enviar enlace de recuperación/i }),
  );
};

describe("ForgotPasswordPage (CM-IDN-008 / RF-AUTH-04/CA-01, HU-AUTH-03/CA-01)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("renderiza el grupo centrado, formulario, assets aprobados y pie independiente", () => {
    render(<ForgotPasswordPage />);

    const heading = screen.getByRole("heading", {
      name: "Recuperar contraseña",
    });
    const group = heading.parentElement!;
    const panel = screen.getByRole("region", {
      name: /recuperación de acceso/i,
    });
    expect(group.parentElement).toHaveClass("flex-1", "justify-center");
    expect(group).toHaveClass("my-auto");
    expect(panel).toHaveClass(
      "overflow-y-auto",
      "lg:w-[32%]",
      "lg:max-w-[480px]",
      "px-10",
      "py-8",
    );
    expect(group).toHaveClass("w-full", "py-6");
    expect(group).not.toHaveClass("max-w-[370px]");
    expect(screen.getByRole("main")).toHaveClass("h-dvh", "w-full");
    expect(
      screen.getByRole("region", { name: "Acompañamiento universitario" }),
    ).toHaveClass("flex-1", "min-w-0");
    expect(
      within(group).getByRole("img", { name: /escudo de la universidad/i }),
    ).toHaveAttribute("src", expect.stringContaining("unsch-escudo.png"));
    expect(group).toContainElement(
      screen.getByLabelText(/^correo electrónico$/i),
    );
    expect(
      screen.getByRole("button", { name: "Enviar enlace de recuperación" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Ingresa el correo con el que creaste tu cuenta y te indicaremos cómo recuperar el acceso.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Usa el mismo correo que registraste en CampusMente."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Volver al inicio de sesión" }),
    ).toHaveAttribute("href", "/login");
    const footer = screen.getByText(
      /CampusMente garantiza la confidencialidad/i,
    );
    expect(panel).toContainElement(footer);
    expect(group).not.toContainElement(footer);
    expect(footer).toHaveClass("w-full", "shrink-0");
    expect(footer).not.toHaveClass("max-w-[370px]");
    expect(
      screen.queryByText(/línea 113|emergencia emocional/i),
    ).not.toBeInTheDocument();
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
    expect(footer).toHaveTextContent("Ley N° 29733");
    expect(
      screen.getByRole("img", { name: /estudiantes universitarios/i }),
    ).toHaveAttribute("src", expect.stringContaining("register-campus.jpg"));
    expect(
      screen.getByRole("heading", { name: "Retoma tu camino, a tu ritmo." }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Estamos aquí para acompañarte en tu etapa universitaria.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /google/i }),
    ).not.toBeInTheDocument();
  });

  it("valida correo vacío en el cliente sin disparar petición", async () => {
    render(<ForgotPasswordPage />);
    fireEvent.click(
      screen.getByRole("button", { name: /enviar enlace de recuperación/i }),
    );
    expect(
      await screen.findByText(
        /por favor, ingresa tu correo electrónico institucional/i,
      ),
    ).toBeInTheDocument();
    expect(authApi.forgotPassword).not.toHaveBeenCalled();
  });

  it("valida formato sintáctico de correo inválido", async () => {
    render(<ForgotPasswordPage />);
    submitEmail("correo-invalido");
    expect(
      await screen.findByText(
        /por favor, ingresa un correo electrónico válido/i,
      ),
    ).toBeInTheDocument();
    expect(authApi.forgotPassword).not.toHaveBeenCalled();
  });

  it.each(["estudiante@unsch.edu.pe", "estudiante@example.com"])(
    "envío exitoso de %s muestra notificación uniforme anti-enumeración y permite volver al formulario",
    async (email) => {
      vi.mocked(authApi.forgotPassword).mockResolvedValueOnce({
        success: true,
        message: "Respuesta del servidor",
      });
      render(<ForgotPasswordPage />);
      submitEmail(`  ${email}  `);
      const heading = await screen.findByRole("heading", {
        name: "Revisa tu correo",
      });
      expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
      expect(screen.getByText(genericMessage)).toBeInTheDocument();
      expect(authApi.forgotPassword).toHaveBeenCalledWith({ email });
      expect(heading.closest(".my-auto")?.parentElement).toHaveClass(
        "justify-center",
      );
      expect(
        screen.queryByText("Respuesta del servidor"),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: /volver al inicio/i }),
      ).toHaveAttribute("href", "/login");
      fireEvent.click(
        screen.getByRole("button", { name: "Solicitar otro enlace" }),
      );
      expect(
        screen.getByRole("heading", { name: "Recuperar contraseña" }),
      ).toBeInTheDocument();
      expect(screen.getByLabelText(/^correo electrónico$/i)).toHaveValue("");
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    },
  );

  it("muestra alerta ante fallo del servidor o red", async () => {
    vi.mocked(authApi.forgotPassword).mockRejectedValueOnce(
      new ApiError("Servicio temporalmente no disponible", 503),
    );
    render(<ForgotPasswordPage />);
    submitEmail("estudiante@unsch.edu.pe");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Servicio temporalmente no disponible",
    );
    expect(screen.getByRole("alert")).toHaveAttribute("aria-live", "assertive");
    expect(
      screen.getByRole("button", { name: /enviar enlace/i }),
    ).toBeEnabled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("bloquea envíos duplicados y no confirma antes de resolver la petición", async () => {
    let resolve!: (value: { success: boolean; message: string }) => void;
    vi.mocked(authApi.forgotPassword).mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
    render(<ForgotPasswordPage />);
    submitEmail("estudiante@example.com");
    const button = screen.getByRole("button", { name: "Enviando…" });
    expect(button).toBeDisabled();
    expect(screen.getByLabelText(/^correo electrónico$/i)).toBeDisabled();
    fireEvent.submit(button.closest("form")!);
    expect(authApi.forgotPassword).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await act(async () =>
      resolve({ success: true, message: "Respuesta genérica" }),
    );
    expect(screen.getByText(genericMessage)).toBeInTheDocument();
  });
});
