import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
  cleanup,
} from "@testing-library/react";
import React from "react";
import ConsentPage from "./consent/page";
import LoginPage from "./login/page";
import { consentsApi, ApiError } from "@/lib/api-client";
import * as authContext from "@/lib/auth-context";
import {
  ConsentCode,
  canDiscardAssessment,
  AssessmentStatus,
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
} from "@campusmente/contracts";

const testUser: AuthenticatedUser = {
  id: "u-student-01",
  email: "estudiante@unsch.edu.pe",
  roles: [UserRole.STUDENT],
  status: AccountStatus.ACTIVE,
  fullName: "Estudiante Resiliencia UNSCH",
};

// Mock de next/navigation
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
  }),
}));

// Mock de api-client
vi.mock("@/lib/api-client", async () => {
  const actual = await vi.importActual<any>("@/lib/api-client");
  return {
    ...actual,
    consentsApi: {
      getCurrent: vi.fn(),
      getMe: vi.fn(),
      accept: vi.fn(),
      revoke: vi.fn(),
    },
    authApi: {
      ...actual.authApi,
      googleCapability: vi.fn().mockResolvedValue({ available: false }),
      googleLinkStatus: vi.fn().mockResolvedValue({
        available: false,
        ready: false,
        needsLogin: false,
      }),
      login: vi.fn(),
    },
  };
});

describe("Verificación de Conexión Lenta, Reintentos y Resiliencia (CM-QAL-003 / Spec S3)", () => {
  const mockLogin = vi.fn();
  const mockRefresh = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockLogin.mockReset();
    mockRefresh.mockReset().mockResolvedValue(testUser);
    cleanup();

    vi.spyOn(authContext, "useAuth").mockReturnValue({
      user: null,
      isLoading: false,
      error: null,
      login: mockLogin,
      register: vi.fn(),
      logout: vi.fn(),
      refreshUser: mockRefresh,
    });
  });

  afterEach(() => {
    cleanup();
  });

  describe("1. Preservación de Confirmado ante Conexión Lenta y Fallos Parciales (Spec S3 / RNF-PERF-08)", () => {
    const mockConsents = [
      {
        code: ConsentCode.GENERAL_PRIVACY,
        version: "1.0",
        title: "Privacidad General",
        description: "Tratamiento confidencial",
        contentMarkdown: "Términos de privacidad",
        requiredFor: ["EVALUATION"],
        accepted: false,
      },
      {
        code: ConsentCode.QR_SHARING,
        version: "1.0",
        title: "Compartir QR",
        description: "Pase voluntario",
        contentMarkdown: "Términos QR",
        requiredFor: ["QR"],
        accepted: false,
      },
    ];

    it("no debe perder los ítems ya confirmados si la conexión falla durante un lote (S3)", async () => {
      vi.mocked(consentsApi.getCurrent).mockResolvedValueOnce(
        mockConsents as any,
      );

      // Primer consentimiento se acepta con éxito
      vi.mocked(consentsApi.accept)
        .mockResolvedValueOnce({
          status: "ACCEPTED",
          consentCode: ConsentCode.GENERAL_PRIVACY,
          version: "1.0",
          acceptedAt: new Date().toISOString(),
        } as any)
        // Segundo consentimiento falla por desconexión / timeout
        .mockRejectedValueOnce(
          new Error(
            "Timeout de conexión con el servidor (504 Gateway Timeout)",
          ),
        );

      const { container } = render(<ConsentPage />);

      // Esperar a que cargue
      await waitFor(() => {
        expect(
          screen.getByText("Privacidad y tratamiento de información"),
        ).toBeDefined();
      });

      // Seleccionar ambos consentimientos directamente por selector de input name
      const inputPrivacy = container.querySelector<HTMLInputElement>(
        `input[name="${ConsentCode.GENERAL_PRIVACY}"]`,
      )!;
      const inputQr = container.querySelector<HTMLInputElement>(
        `input[name="${ConsentCode.QR_SHARING}"]`,
      )!;

      expect(inputPrivacy).toBeDefined();
      expect(inputQr).toBeDefined();

      fireEvent.click(inputPrivacy);
      fireEvent.click(inputQr);

      // Confirmar envío con el botón de aceptación
      const submitBtn = screen.getByRole("button", {
        name: /Aceptar y habilitar seleccionados/i,
      });
      fireEvent.click(submitBtn);

      // Validar que el primer consentimiento confirmado se preservó en la UI como "Consentimiento vigente aceptado"
      await waitFor(() => {
        expect(
          screen.getByText(/Consentimiento vigente aceptado/i),
        ).toBeDefined();
      });

      // Validar que se informa al usuario del error con role="alert" sin borrar lo guardado
      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toContain(
        "Timeout de conexión con el servidor",
      );
      // No contiene stack traces ni basura técnica
      expect(alert.textContent).not.toContain("node_modules");
      expect(alert.textContent).not.toContain("stack");
    }, 15000);

    it("evaluación confirmada no puede ser descartada ni borrada arbitrariamente (Spec S3 / CM-EVA-009)", () => {
      // Un borrador en progreso puede descartarse
      const draftResult = canDiscardAssessment(AssessmentStatus.DRAFT);
      expect(draftResult.allowed).toBe(true);

      // Una evaluación confirmada/completada jamás se puede descartar
      const completedResult = canDiscardAssessment(AssessmentStatus.SUBMITTED);
      expect(completedResult.allowed).toBe(false);
      expect(completedResult.reason).toContain(
        "Solo los borradores en progreso pueden ser descartados",
      );
    });
  });

  describe("2. Prevención de Envíos y Acciones Duplicadas (Anti-Doble Clic / Spec S3 / RNF-USE-07)", () => {
    it("el botón de envío debe deshabilitarse durante la solicitud y prevenir doble despacho concurrente", async () => {
      let resolveSlowRequest: ((val: any) => void) | null = null;
      const slowLoginPromise = new Promise((resolve) => {
        resolveSlowRequest = resolve;
      });

      mockLogin.mockReturnValue(slowLoginPromise);

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/^correo electrónico$/i);
      const passwordInput = screen.getByLabelText(/^contraseña/i);
      const submitButton = screen.getByRole("button", { name: "Ingresar" });

      fireEvent.change(emailInput, {
        target: { value: "estudiante@unsch.edu.pe" },
      });
      fireEvent.change(passwordInput, { target: { value: "Segura123!" } });

      // Simular doble clic rápido en el botón
      fireEvent.click(submitButton);
      fireEvent.click(submitButton);
      fireEvent.click(submitButton);

      // Solo se debe haber llamado exactamente una vez a login
      expect(mockLogin).toHaveBeenCalledTimes(1);

      // El botón debe mostrar estado deshabilitado / ocupado
      expect(submitButton).toHaveProperty("disabled", true);
      expect(submitButton.textContent).toContain("Ingresando");

      // Resolver la petición lenta
      await act(async () => {
        if (resolveSlowRequest) {
          resolveSlowRequest(testUser);
        }
      });
    });
  });

  describe("3. Presentación de Errores Sin Exposición de Stack Traces (Spec S3 / RNF-USE-06)", () => {
    it("ante fallo inesperado o error del servidor, jamás debe renderizar stack trace en la interfaz", async () => {
      // Simular un error severo con stack trace interno de Node.js
      const internalServerException = new ApiError(
        "El servicio no se encuentra disponible temporalmente.",
        500,
        "INTERNAL_SERVER_ERROR",
      );
      internalServerException.stack = `Error: El servicio no se encuentra disponible\n    at PostgresDriver.query (node_modules/pg/lib/driver.js:45:12)\n    at UserService.login (apps/api/src/auth/user.service.ts:182:9)\n    at Object.run (node:internal/process/task_queues:95:5)`;

      mockLogin.mockRejectedValueOnce(internalServerException);

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/^correo electrónico$/i);
      const passwordInput = screen.getByLabelText(/^contraseña/i);
      const submitButton = screen.getByRole("button", { name: "Ingresar" });

      fireEvent.change(emailInput, {
        target: { value: "estudiante@unsch.edu.pe" },
      });
      fireEvent.change(passwordInput, { target: { value: "Password123!" } });

      fireEvent.click(submitButton);

      const alert = await screen.findByRole("alert");
      expect(alert).toBeDefined();
      expect(alert.textContent).toContain(
        "El servicio no se encuentra disponible temporalmente.",
      );

      // Verificación estricta de cero fuga de stack traces en el DOM renderizado
      const fullHtml = document.body.innerHTML;
      expect(fullHtml).not.toContain("PostgresDriver");
      expect(fullHtml).not.toContain("apps/api/src");
      expect(fullHtml).not.toContain("node_modules");
      expect(fullHtml).not.toContain("task_queues");
      expect(fullHtml).not.toContain("at Object.run");
    });

    it("ante error de red sin cuerpo estructurado, muestra mensaje comprensible sin colapsar la UI", async () => {
      mockLogin.mockRejectedValueOnce(new TypeError("Failed to fetch"));

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/^correo electrónico$/i);
      const passwordInput = screen.getByLabelText(/^contraseña/i);
      const submitButton = screen.getByRole("button", { name: "Ingresar" });

      fireEvent.change(emailInput, {
        target: { value: "estudiante@unsch.edu.pe" },
      });
      fireEvent.change(passwordInput, { target: { value: "Password123!" } });

      fireEvent.click(submitButton);

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toContain("Failed to fetch");

      // La UI no colapsa y el botón vuelve a estar habilitado para reintentar
      expect(submitButton).toHaveProperty("disabled", false);
    });
  });
});
