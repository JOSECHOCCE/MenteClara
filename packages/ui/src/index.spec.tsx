import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import {
  tokens,
  Button,
  Input,
  Alert,
  Card,
  SafeHtml,
  SafeMarkdown,
  ProvenanceBadge,
  MaintenanceNotice,
} from "./index.js";

/* ==================================================================
   1. Tokens de Diseño — Completitud y Accesibilidad WCAG AA
   ================================================================== */
describe("@campusmente/ui — Tokens de Diseño Accesibles (WCAG AA)", () => {
  it("debe definir la paleta de colores institucional (teal)", () => {
    expect(tokens.colors.primary[600]).toBe("#0d9488");
    expect(tokens.colors.primary[900]).toBe("#134e4a");
  });

  it("debe reservar colores de crisis según ADR-003", () => {
    expect(tokens.colors.crisis[600]).toBe("#e11d48");
    expect(tokens.colors.crisis[700]).toBe("#be123c");
  });

  it("debe definir radios de borde consistentes", () => {
    expect(tokens.radius.sm).toBe("0.25rem");
    expect(tokens.radius.full).toBe("9999px");
  });

  it("debe definir paleta neutral completa", () => {
    expect(tokens.colors.neutral[50]).toBe("#f8fafc");
    expect(tokens.colors.neutral[200]).toBe("#e2e8f0");
    expect(tokens.colors.neutral[500]).toBe("#64748b");
    expect(tokens.colors.neutral[700]).toBe("#334155");
    expect(tokens.colors.neutral[900]).toBe("#0f172a");
  });

  it("debe definir paleta warning (ámbar cálido)", () => {
    expect(tokens.colors.warning[50]).toBe("#fffbeb");
    expect(tokens.colors.warning[500]).toBe("#f59e0b");
    expect(tokens.colors.warning[700]).toBe("#b45309");
  });
});

/* ==================================================================
   2. Button — Variantes, accesibilidad y estados
   ================================================================== */
describe("@campusmente/ui — Button", () => {
  it("renderiza un <button> con texto visible", () => {
    render(<Button>Guardar</Button>);
    const btn = screen.getByRole("button", { name: "Guardar" });
    expect(btn).toBeInTheDocument();
    expect(btn.tagName).toBe("BUTTON");
  });

  it("aplica variante primary por defecto", () => {
    render(<Button>Acción</Button>);
    const btn = screen.getByRole("button", { name: "Acción" });
    expect(btn.className).toContain("bg-teal-600");
  });

  it("aplica variante crisis con colores rose", () => {
    render(<Button variant="crisis">Ayuda</Button>);
    const btn = screen.getByRole("button", { name: "Ayuda" });
    expect(btn.className).toContain("bg-rose-600");
  });

  it("aplica variante secondary con fondo sutil", () => {
    render(<Button variant="secondary">Cancelar</Button>);
    const btn = screen.getByRole("button", { name: "Cancelar" });
    expect(btn.className).toContain("bg-slate-100");
  });

  it("aplica variante outline con borde", () => {
    render(<Button variant="outline">Volver</Button>);
    const btn = screen.getByRole("button", { name: "Volver" });
    expect(btn.className).toContain("border");
  });

  it("muestra estado de carga con aria-busy=true", () => {
    render(<Button isLoading>Enviando</Button>);
    const btn = screen.getByRole("button");
    expect(btn).toHaveAttribute("aria-busy", "true");
    expect(btn).toBeDisabled();
    expect(screen.getByText("Cargando...")).toBeInTheDocument();
  });

  it("no muestra spinner cuando no está cargando", () => {
    render(<Button>Normal</Button>);
    expect(screen.queryByText("Cargando...")).not.toBeInTheDocument();
  });

  it("deshabilita el botón cuando disabled=true", () => {
    render(<Button disabled>Deshabilitado</Button>);
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("tiene clases de foco visible para navegación por teclado", () => {
    render(<Button>Foco</Button>);
    const btn = screen.getByRole("button", { name: "Foco" });
    expect(btn.className).toContain("focus-visible:ring-2");
    expect(btn.className).toContain("focus-visible:ring-offset-2");
  });

  it("dispara onClick al hacer clic", () => {
    let clicked = false;
    render(
      <Button
        onClick={() => {
          clicked = true;
        }}
      >
        Clic
      </Button>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Clic" }));
    expect(clicked).toBe(true);
  });

  it("no dispara onClick cuando está deshabilitado", () => {
    let clicked = false;
    render(
      <Button
        disabled
        onClick={() => {
          clicked = true;
        }}
      >
        Deshabilitado
      </Button>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(clicked).toBe(false);
  });
});

/* ==================================================================
   3. Input — Etiquetas, errores y accesibilidad
   ================================================================== */
describe("@campusmente/ui — Input", () => {
  it("renderiza con etiqueta asociada por htmlFor", () => {
    render(<Input label="Correo electrónico" id="email-input" />);
    const input = screen.getByLabelText("Correo electrónico");
    expect(input).toBeInTheDocument();
    expect(input.tagName).toBe("INPUT");
  });

  it("genera un id automático si no se proporciona", () => {
    render(<Input label="Nombre" />);
    const input = screen.getByLabelText("Nombre");
    expect(input).toHaveAttribute("id");
    expect(input.id).not.toBe("");
  });

  it("muestra indicador de campo requerido", () => {
    render(<Input label="Contraseña" required />);
    const input = screen.getByLabelText(/Contraseña/);
    expect(input).toBeRequired();
    expect(screen.getByText("*")).toBeInTheDocument();
  });

  it("muestra error con aria-invalid y aria-describedby", () => {
    render(
      <Input label="Email" id="email" error="Formato de correo inválido" />,
    );
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", "email-error");

    const errorMsg = screen.getByRole("alert");
    expect(errorMsg).toHaveTextContent("Formato de correo inválido");
  });

  it("muestra texto de ayuda cuando no hay error", () => {
    render(
      <Input
        label="Teléfono"
        id="phone"
        helperText="Incluye el código de país"
      />,
    );
    const input = screen.getByLabelText("Teléfono");
    expect(input).toHaveAttribute("aria-describedby", "phone-helper");
    expect(screen.getByText("Incluye el código de país")).toBeInTheDocument();
  });

  it("prioriza error sobre texto de ayuda", () => {
    render(
      <Input
        label="Campo"
        id="test"
        error="Obligatorio"
        helperText="Este texto no se muestra"
      />,
    );
    expect(screen.getByText("Obligatorio")).toBeInTheDocument();
    expect(
      screen.queryByText("Este texto no se muestra"),
    ).not.toBeInTheDocument();
  });

  it("aplica clases de error al borde del input", () => {
    render(<Input label="Error" error="Falla" />);
    const input = screen.getByLabelText("Error");
    expect(input.className).toContain("border-rose-500");
  });

  it("aplica clases normales sin error", () => {
    render(<Input label="Normal" />);
    const input = screen.getByLabelText("Normal");
    expect(input.className).toContain("border-slate-300");
    expect(input.className).toContain("focus:ring-teal-500");
  });
});

/* ==================================================================
   4. Alert — Roles semánticos y variantes
   ================================================================== */
describe("@campusmente/ui — Alert", () => {
  it("renderiza alerta informativa con role=status", () => {
    render(<Alert>Información general</Alert>);
    const alert = screen.getByRole("status");
    expect(alert).toBeInTheDocument();
    expect(alert).toHaveTextContent("Información general");
  });

  it("renderiza alerta de crisis con role=alert (asertivo)", () => {
    render(
      <Alert variant="crisis" title="Protocolo de crisis">
        Contacte al servicio de emergencias
      </Alert>,
    );
    const alert = screen.getByRole("alert");
    expect(alert).toBeInTheDocument();
    expect(alert.className).toContain("bg-rose-50");
    expect(alert.className).toContain("border-rose-300");
  });

  it("renderiza alerta warning con role=status", () => {
    render(<Alert variant="warning">Indicador moderado</Alert>);
    const alert = screen.getByRole("status");
    expect(alert.className).toContain("bg-amber-50");
  });

  it("renderiza alerta success con estilos teal", () => {
    render(<Alert variant="success">Todo correcto</Alert>);
    const alert = screen.getByRole("status");
    expect(alert.className).toContain("bg-teal-50");
  });

  it("muestra título como encabezado h3", () => {
    render(<Alert title="Título importante">Contenido</Alert>);
    const heading = screen.getByRole("heading", { level: 3 });
    expect(heading).toHaveTextContent("Título importante");
  });

  it("no muestra encabezado sin prop title", () => {
    render(<Alert>Sin título</Alert>);
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });
});

/* ==================================================================
   5. Card — Semántica, estructura y slots
   ================================================================== */
describe("@campusmente/ui — Card", () => {
  it("renderiza como <article> semántico", () => {
    render(<Card>Contenido de tarjeta</Card>);
    const article = screen.getByRole("article");
    expect(article).toBeInTheDocument();
    expect(article).toHaveTextContent("Contenido de tarjeta");
  });

  it("muestra título como encabezado h3", () => {
    render(<Card title="Título de tarjeta">Contenido</Card>);
    const heading = screen.getByRole("heading", { level: 3 });
    expect(heading).toHaveTextContent("Título de tarjeta");
  });

  it("no muestra encabezado sin prop title", () => {
    render(<Card>Solo contenido</Card>);
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("renderiza footer cuando se proporciona", () => {
    render(<Card footer={<span>Pie de tarjeta</span>}>Contenido</Card>);
    expect(screen.getByText("Pie de tarjeta")).toBeInTheDocument();
  });

  it("no renderiza footer cuando no se proporciona", () => {
    const { container } = render(<Card>Sin footer</Card>);
    const footerDiv = container.querySelector(
      ".border-t.border-slate-200.px-6.py-3",
    );
    expect(footerDiv).not.toBeInTheDocument();
  });

  it("acepta clases CSS adicionales", () => {
    render(<Card className="custom-class">Contenido</Card>);
    const article = screen.getByRole("article");
    expect(article.className).toContain("custom-class");
  });

  it("tiene borde con contraste accesible (border-slate-200)", () => {
    render(<Card>Contraste</Card>);
    const article = screen.getByRole("article");
    expect(article.className).toContain("border-slate-200");
  });
});

/* ==================================================================
   6. SafeHtml & SafeMarkdown — Sanitización contra XSS (RNF-SEC-07/CA-02)
   ================================================================== */
describe("@campusmente/ui — Sanitización de Renderizado Seguro", () => {
  describe("SafeHtml", () => {
    it("renderiza HTML seguro permitido correctamente", () => {
      const html =
        "<p>Texto con <strong>negrita</strong> y <em>énfasis</em></p>";
      const { container } = render(<SafeHtml html={html} />);
      expect(container.querySelector("strong")).toHaveTextContent("negrita");
      expect(container.querySelector("em")).toHaveTextContent("énfasis");
    });

    it("neutraliza etiquetas <script> y no las inyecta en el DOM (RNF-SEC-07/CA-02)", () => {
      const xss = "<span>Bienvenido</span><script>alert('xss')</script>";
      const { container } = render(<SafeHtml html={xss} />);
      expect(container.querySelector("script")).toBeNull();
      expect(container.textContent).toContain("Bienvenido");
      expect(container.textContent).not.toContain("alert('xss')");
    });

    it("elimina manejadores de eventos maliciosos como onerror o onload", () => {
      const xss = `<img src="invalido.png" onerror="window.pwned=true" alt="Avatar" />`;
      const { container } = render(<SafeHtml html={xss} />);
      const img = container.querySelector("img");
      expect(img).toBeInTheDocument();
      expect(img?.getAttribute("onerror")).toBeNull();
    });

    it("neutraliza enlaces con javascript: y fuerza rel='noopener noreferrer'", () => {
      const link = `<a href="javascript:alert(1)">Peligro</a> <a href="https://unsch.edu.pe">UNSCH</a>`;
      const { container } = render(<SafeHtml html={link} />);
      const links = container.querySelectorAll("a");
      expect(links[0].getAttribute("href")).toBe("#");
      expect(links[1].getAttribute("href")).toBe("https://unsch.edu.pe");
      expect(links[1].getAttribute("rel")).toContain("noopener noreferrer");
    });
  });

  describe("SafeMarkdown", () => {
    it("renderiza texto Markdown con formato seguro", () => {
      const md =
        "### Título de Guía\nEste es un texto **destacado** con una lista:\n- Paso 1\n- Paso 2";
      const { container } = render(<SafeMarkdown content={md} />);
      expect(container.querySelector("h3")).toHaveTextContent("Título de Guía");
      expect(container.querySelector("strong")).toHaveTextContent("destacado");
      expect(container.querySelectorAll("li")).toHaveLength(2);
    });

    it("neutraliza payloads HTML/XSS incrustados en Markdown", () => {
      const md =
        "Texto normal <script>alert(1)</script> y más texto <iframe src='evil.com'></iframe>";
      const { container } = render(<SafeMarkdown content={md} />);
      expect(container.querySelector("script")).toBeNull();
      expect(container.querySelector("iframe")).toBeNull();
      expect(container.textContent).toContain("Texto normal");
      expect(container.textContent).toContain("y más texto");
    });

    it("soporta enlaces legítimos en Markdown con seguridad rel='noopener noreferrer'", () => {
      const md =
        "Visita [Portal UNSCH](https://unsch.edu.pe) o [Maligno](javascript:alert(2))";
      const { container } = render(<SafeMarkdown content={md} />);
      const links = container.querySelectorAll("a");
      expect(links[0].getAttribute("href")).toBe("https://unsch.edu.pe");
      expect(links[0].getAttribute("rel")).toContain("noopener noreferrer");
      expect(links[1].getAttribute("href")).toBe("#");
    });
  });

  describe("MaintenanceNotice (CM-QAL-008 / S8 / RNF-DISP-07)", () => {
    it("renderiza el aviso con rol de accesibilidad y distinción clínica obligatoria", () => {
      render(<MaintenanceNotice />);
      const statusRegion = screen.getByRole("status");
      expect(statusRegion).toBeInTheDocument();
      expect(
        screen.getByText("Mantenimiento Técnico Programado"),
      ).toBeInTheDocument();

      // Regla S8: Mantenimiento NO se confunde con cierre clínico
      expect(
        screen.getByText(/NO ha sido cerrado, cancelado ni dado de alta/i),
      ).toBeInTheDocument();

      // Canales de emergencia estáticos e inmutables (Línea 113)
      expect(screen.getByText(/Línea 113 Salud/i)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /113/i })).toHaveAttribute(
        "href",
        "tel:113",
      );
    });

    it("muestra tiempo estimado si se proporciona", () => {
      render(<MaintenanceNotice estimatedRestoration="Domingo 03:00 AM UTC" />);
      expect(screen.getByText(/Domingo 03:00 AM UTC/i)).toBeInTheDocument();
    });
  });
});
