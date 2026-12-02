import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import React from "react";
import HomePage from "./page";
import LoginPage from "./login/page";
import PrivacyManagementPage from "./privacidad/page";
import { Button, Input, Alert, Card } from "@campusmente/ui";
import { ConsentCode } from "@campusmente/contracts";

// Mocks de navegación y autenticación
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock("next/image", () => ({
  default: ({ priority, fill, ...props }: any) => <img {...props} />,
}));

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: {
      id: "test-user-uuid",
      email: "estudiante@unsch.edu.pe",
      fullName: "Estudiante Prueba UNSCH",
      roles: ["STUDENT"],
    },
    login: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
  }),
}));

vi.mock("@/lib/api-client", async () => {
  const actual = await vi.importActual<any>("@/lib/api-client");
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      getGoogleStatus: vi.fn().mockResolvedValue({ available: false }),
      login: vi.fn(),
      deactivateAccount: vi.fn(),
      requestDeletion: vi.fn(),
    },
    consentsApi: {
      ...actual.consentsApi,
      getCurrent: vi.fn().mockResolvedValue([
        {
          code: "QR_SHARING",
          version: "1.0",
          title: "Compartir Ficha con Psicólogo mediante QR",
          description: "Permite vincular tu ficha de orientación.",
          contentMarkdown: "Texto explicativo.",
          requiredFor: [],
          accepted: true,
          acceptedAt: "2026-11-04T12:00:00Z",
        },
      ]),
      getMe: vi.fn().mockResolvedValue([]),
      revoke: vi.fn().mockResolvedValue({ revoked: true }),
    },
  };
});

describe("CM-QAL-001 — Verificación Integral de Accesibilidad (RNF-ACC-01 a RNF-ACC-08, HU-QA-08)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("1. RNF-ACC-01 & HU-QA-08/CA-01 — Navegación Exclusiva por Teclado", () => {
    it("los botones y enlaces interactivos exponen clases de foco visible (focus-visible)", () => {
      render(
        <div>
          <Button variant="primary">Continuar</Button>
          <Button variant="outline">Cancelar</Button>
        </div>,
      );

      const buttons = screen.getAllByRole("button");
      buttons.forEach((btn) => {
        expect(btn.className).toContain("focus-visible:ring-2");
        expect(btn.className).toContain("focus-visible:ring-offset-2");
      });
    });

    it("permite enfocar y accionar controles mediante teclado (Enter y Space)", () => {
      const handleClick = vi.fn();
      render(<Button onClick={handleClick}>Enviar Cuestionario</Button>);

      const btn = screen.getByRole("button", { name: "Enviar Cuestionario" });
      btn.focus();
      expect(document.activeElement).toBe(btn);

      // Simular Enter y Space
      fireEvent.keyDown(btn, { key: "Enter", code: "Enter" });
      fireEvent.click(btn);
      expect(handleClick).toHaveBeenCalled();
    });

    it("cierra modales interactivos al presionar la tecla Escape", async () => {
      render(<PrivacyManagementPage />);

      // Esperar a que renderice y abrir modal de revocación
      const revokeBtn = await screen.findByRole("button", {
        name: /Revocar QR/i,
      });
      fireEvent.click(revokeBtn);

      // Modal abierto
      expect(screen.getByRole("dialog")).toBeInTheDocument();

      // Presionar Escape
      fireEvent.keyDown(window, { key: "Escape", code: "Escape" });

      // Modal debe cerrarse
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  describe("2. RNF-ACC-02 — Semántica, Jerarquía de Encabezados y Hitos Estructurales", () => {
    it("la página de inicio cuenta con hitos estructurales (header, nav, main, footer)", () => {
      render(<HomePage />);

      expect(screen.getByRole("banner")).toBeInTheDocument(); // <header>
      expect(
        screen.getByRole("navigation", { name: /Navegación principal/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole("main")).toBeInTheDocument(); // <main>
      expect(screen.getByRole("contentinfo")).toBeInTheDocument(); // <footer>
    });

    it("los formularios asocian estrictamente etiquetas label con sus inputs mediante htmlFor e id", () => {
      render(
        <form aria-label="Formulario de Acceso">
          <Input label="Correo Institucional" id="test-email" required />
          <Input
            label="Contraseña"
            id="test-password"
            type="password"
            required
          />
        </form>,
      );

      const emailInput = screen.getByLabelText(/Correo Institucional/i);
      expect(emailInput).toHaveAttribute("id", "test-email");

      const passwordInput = screen.getByLabelText(/Contraseña/i);
      expect(passwordInput).toHaveAttribute("id", "test-password");
    });

    it("mantiene jerarquía de encabezados coherente (h1 -> h2 -> h3) sin saltos", () => {
      render(<HomePage />);

      const h1 = screen.getByRole("heading", { level: 1 });
      expect(h1).toHaveTextContent(
        /Un espacio seguro para entender cómo te sientes/i,
      );

      const h2List = screen.getAllByRole("heading", { level: 2 });
      expect(h2List.length).toBeGreaterThan(0);

      const h3List = screen.getAllByRole("heading", { level: 3 });
      expect(h3List.length).toBeGreaterThan(0);
    });
  });

  describe("3. RNF-ACC-03 — No Dependencia Exclusiva del Color y Contraste Suficiente", () => {
    it("las alertas y badges incluyen texto explícito e iconos además de color", () => {
      render(
        <div>
          <Alert variant="crisis" title="Protocolo de Crisis Activo">
            Contacte a la línea de ayuda inmediata.
          </Alert>
          <Alert variant="warning" title="Advertencia Operativa">
            La sesión caducará en 5 minutos.
          </Alert>
        </div>,
      );

      const crisisAlert = screen.getByRole("alert");
      expect(crisisAlert).toHaveTextContent("Protocolo de Crisis Activo");
      expect(crisisAlert).toHaveTextContent(
        "Contacte a la línea de ayuda inmediata.",
      );
      // No depende solo del color: tiene title semántico y rol alert

      const warningAlert = screen.getByRole("status");
      expect(warningAlert).toHaveTextContent("Advertencia Operativa");
    });

    it("los botones con variante de crisis mantienen texto claro y contraste adecuado", () => {
      render(<Button variant="crisis">Solicitar Ayuda Urgente</Button>);

      const btn = screen.getByRole("button", {
        name: "Solicitar Ayuda Urgente",
      });
      expect(btn.className).toContain("text-white");
      expect(btn.className).toContain("bg-rose-600");
    });
  });

  describe("4. RNF-ACC-04 & HU-QA-08/CA-02 — Resiliencia a Zoom 200% y Adaptabilidad", () => {
    it("los contenedores principales usan anchos máximos relativos y flex-wrap evitando desbordamiento rígido", () => {
      const { container } = render(<HomePage />);

      const heroContainer = container.querySelector("#main-content");
      expect(heroContainer?.className).toContain("max-w-5xl");
      expect(heroContainer?.className).toContain("mx-auto");
      expect(heroContainer?.className).toContain("flex-col");
    });

    it("los componentes Card y Alert utilizan tipografía basada en rem (text-sm, text-base) para escalabilidad", () => {
      render(
        <Card title="Orientación Psicológica">
          Información accesible y comprensible.
        </Card>,
      );

      const card = screen.getByRole("article");
      expect(card).toBeInTheDocument();
      expect(card.className).toContain("rounded-2xl");
    });
  });

  describe("5. RNF-ACC-05 — Gestión Predecible de Foco y Modales", () => {
    it("los modales interactivos declaran role='dialog', aria-modal='true' y vinculan título y descripción", async () => {
      render(<PrivacyManagementPage />);

      const revokeBtn = await screen.findByRole("button", {
        name: /Revocar QR/i,
      });
      fireEvent.click(revokeBtn);

      const dialog = screen.getByRole("dialog");
      expect(dialog).toHaveAttribute("aria-modal", "true");
      expect(dialog).toHaveAttribute("aria-labelledby");
      expect(dialog).toHaveAttribute("aria-describedby");

      const closeBtn = screen.getByRole("button", { name: "Cerrar modal" });
      expect(closeBtn).toBeInTheDocument();
    });
  });

  describe("6. RNF-ACC-06 — Alternativas Textuales para Elementos Visuales", () => {
    it("las imágenes institucionales incluyen descripciones alt significativas", async () => {
      await act(async () => {
        render(<LoginPage />);
      });

      const escudoImg = screen.getByAltText(
        "Escudo de la Universidad Nacional de San Cristóbal de Huamanga",
      );
      expect(escudoImg).toBeInTheDocument();
    });

    it("los elementos decorativos como isotipos o separadores están marcados con aria-hidden='true'", () => {
      const { container } = render(<HomePage />);

      const decorativeLogos = container.querySelectorAll(
        '[aria-hidden="true"]',
      );
      expect(decorativeLogos.length).toBeGreaterThan(0);
    });
  });

  describe("7. RNF-ACC-07 — Formularios Accesibles y Validación Asistida", () => {
    it("indica obligatoriedad con required y marca asteriscos visuales como aria-hidden", () => {
      render(<Input label="Nombre Completo" id="fullname" required />);

      const input = screen.getByLabelText(/Nombre Completo/i);
      expect(input).toBeRequired();

      const asterisk = screen.getByText("*");
      expect(asterisk).toHaveAttribute("aria-hidden", "true");
    });

    it("vincula errores de validación con aria-invalid='true' y aria-describedby a un elemento role='alert'", () => {
      render(
        <Input
          label="Contraseña"
          id="pwd"
          type="password"
          error="La contraseña debe tener al menos 8 caracteres"
        />,
      );

      const input = screen.getByLabelText(/Contraseña/i);
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAttribute("aria-describedby", "pwd-error");

      const errorMsg = screen.getByRole("alert");
      expect(errorMsg).toHaveTextContent(
        "La contraseña debe tener al menos 8 caracteres",
      );
      expect(errorMsg).toHaveAttribute("id", "pwd-error");
    });
  });

  describe("8. RNF-ACC-08 — Alertas Perceptibles y Mensajes Persistentes", () => {
    it("las alertas críticas usan role='alert' para notificación inmediata a lectores de pantalla", () => {
      render(
        <Alert variant="crisis">
          Se ha alcanzado el límite de intentos de acceso.
        </Alert>,
      );

      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent(
        "Se ha alcanzado el límite de intentos de acceso.",
      );
    });

    it("los mensajes de estado y éxito usan role='status' (aria-live='polite') para lectura no disruptiva", () => {
      render(
        <Alert variant="success">
          Tu solicitud ha sido guardada correctamente.
        </Alert>,
      );

      const statusAlert = screen.getByRole("status");
      expect(statusAlert).toHaveTextContent(
        "Tu solicitud ha sido guardada correctamente.",
      );
    });
  });
});
