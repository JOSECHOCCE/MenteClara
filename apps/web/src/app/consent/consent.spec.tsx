import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
  within,
} from "@testing-library/react";
import React from "react";
import ConsentPage from "./page";
import { consentsApi } from "@/lib/api-client";
import {
  ConsentCode,
  CANONICAL_CONSENT_VERSIONS,
  type UserConsentItemDto,
} from "@campusmente/contracts";

// Mock de next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

// Mock de auth-context
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: {
      id: "u-student-01",
      email: "estudiante@unsch.edu.pe",
      fullName: "Estudiante Consentimiento UNSCH",
      roles: ["STUDENT"],
    },
  }),
}));

// Mock de consentsApi
vi.mock("@/lib/api-client", async () => {
  const actual = await vi.importActual<any>("@/lib/api-client");
  return {
    ...actual,
    consentsApi: {
      getCurrent: vi.fn(),
      getMe: vi.fn(),
      accept: vi.fn(),
    },
  };
});

describe("ConsentPage Frontend (CM-IDN-010 / RF-AUTH-06, RF-LLM-01, RNF-PRI-10, HU-AUTH-04)", () => {
  const mockInitialConsents = [
    {
      code: ConsentCode.GENERAL_PRIVACY,
      version: "1.0",
      title: "Privacidad General y Tratamiento de Datos de Salud",
      description: "Almacenamiento seguro de evaluaciones PHQ-9 y GAD-7.",
      contentMarkdown: "Tus respuestas son estrictamente confidenciales.",
      requiredFor: ["EVALUATION"],
      accepted: false,
      acceptedAt: null,
    },
    {
      code: ConsentCode.LLM_LIMITS,
      version: "1.0",
      title: "Límites del Asistente Virtual / Copiloto de Orientación",
      description: "El asistente no prescribe medicamentos ni diagnostica.",
      contentMarkdown:
        "Tus conversaciones no se comparten con terceros por defecto.",
      requiredFor: ["LLM_ORIENTATION"],
      accepted: false,
      acceptedAt: null,
    },
    {
      code: ConsentCode.QR_SHARING,
      version: "1.0",
      title: "Ficha Resumen y Pase QR de Derivación Voluntaria",
      description: "Generación de ficha cifrada para atención presencial.",
      contentMarkdown: "Tú decides si muestras el QR al profesional.",
      requiredFor: ["QR_GENERATION"],
      accepted: false,
      acceptedAt: null,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(consentsApi.getCurrent).mockResolvedValue(mockInitialConsents);
  });

  it("renderiza el diseño institucional y las tres tarjetas sin contactos de emergencia", async () => {
    render(<ConsentPage />);

    expect(
      screen.getByRole("heading", {
        name: /^consentimiento informado$/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByText(/línea 113|salvaguarda ética/i),
    ).not.toBeInTheDocument();
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
    expect(
      screen.getByRole("img", { name: /escudo de la universidad/i }),
    ).toHaveAttribute("src", expect.stringContaining("unsch-escudo.png"));
    expect(
      screen.getByRole("heading", { name: /tu bienestar, tus decisiones/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /revisar y revocar en privacidad/i }),
    ).toHaveAttribute("href", "/privacidad");

    // Tarjetas presentes
    expect(
      await screen.findByText(
        /privacidad general y tratamiento de datos de salud/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /límites del asistente virtual \/ copiloto de orientación/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/ficha resumen y pase qr de derivación voluntaria/i),
    ).toBeInTheDocument();
  });

  it("garantiza que las casillas de consentimiento inician deseleccionadas por defecto (RNF-PRI-10/CA-01)", async () => {
    render(<ConsentPage />);

    const checkboxes = (await screen.findAllByRole(
      "checkbox",
    )) as HTMLInputElement[];
    expect(checkboxes).toHaveLength(3);

    for (const checkbox of checkboxes) {
      expect(checkbox.checked).toBe(false);
    }
  });

  it("muestra aviso explicativo si el usuario intenta enviar sin seleccionar ninguna casilla", async () => {
    render(<ConsentPage />);

    const submitBtn = await screen.findByRole("button", {
      name: /aceptar y habilitar seleccionados/i,
    });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/no has seleccionado ninguna casilla/i),
    ).toBeInTheDocument();
    expect(consentsApi.accept).not.toHaveBeenCalled();
  });

  it("permite seleccionar una casilla específica y registra la aceptación llamando a consentsApi.accept", async () => {
    vi.mocked(consentsApi.accept).mockResolvedValue({
      consentCode: ConsentCode.GENERAL_PRIVACY,
      version: "1.0",
      status: "ACCEPTED",
      acceptedAt: new Date(),
    });

    render(<ConsentPage />);

    const privacyCheckbox = await screen.findByRole("checkbox", {
      name: /privacidad general y tratamiento de datos de salud/i,
    });
    fireEvent.click(privacyCheckbox);
    expect(privacyCheckbox).toBeChecked();

    const submitBtn = screen.getByRole("button", {
      name: /aceptar y habilitar seleccionados/i,
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(consentsApi.accept).toHaveBeenCalledWith({
        consentCode: ConsentCode.GENERAL_PRIVACY,
        version: "1.0",
      });
    });

    expect(
      await screen.findByText(
        /tus consentimientos han sido registrados exitosamente/i,
      ),
    ).toBeInTheDocument();
  });

  it("permite usar 'Marcar todos los pendientes' para seleccionar todas las casillas", async () => {
    render(<ConsentPage />);

    const markAllBtn = await screen.findByRole("button", {
      name: /marcar todos los pendientes/i,
    });
    fireEvent.click(markAllBtn);

    const checkboxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    for (const checkbox of checkboxes) {
      expect(checkbox.checked).toBe(true);
    }
  });

  it("ofrece enlace visible para continuar a recursos abiertos sin aceptar consentimientos sensibles", async () => {
    render(<ConsentPage />);
    await screen.findAllByRole("checkbox");

    const openResourcesLink = await screen.findByRole("link", {
      name: /continuar a recursos abiertos sin aceptar/i,
    });
    expect(openResourcesLink).toBeInTheDocument();
    expect(openResourcesLink).toHaveAttribute("href", "/dashboard/student");
  });

  it("muestra el badge '✓ Aceptado' y deshabilita la casilla cuando el consentimiento ya fue otorgado", async () => {
    vi.mocked(consentsApi.getCurrent).mockResolvedValue([
      {
        ...mockInitialConsents[0],
        accepted: true,
        acceptedAt: new Date(),
      },
      mockInitialConsents[1],
      mockInitialConsents[2],
    ]);

    render(<ConsentPage />);

    expect(await screen.findByText(/✓ Aceptado/)).toBeInTheDocument();

    const privacyCheckbox = screen.getByRole("checkbox", {
      name: /privacidad general y tratamiento de datos de salud/i,
    }) as HTMLInputElement;

    expect(privacyCheckbox.disabled).toBe(true);
    expect(privacyCheckbox.checked).toBe(true);
  });

  it("omits only the approved sentence from real catalogue terms and preserves every other term", async () => {
    const catalogue: UserConsentItemDto[] = CANONICAL_CONSENT_VERSIONS.map(
      (item) => ({ ...item, accepted: false, acceptedAt: null }),
    );
    vi.mocked(consentsApi.getCurrent).mockResolvedValue(catalogue);
    const { container } = render(<ConsentPage />);
    await screen.findAllByRole("checkbox");
    const sentence =
      "Si estás atravesando una crisis emocional aguda o pensamientos de autolesión, el copiloto te derivará de inmediato a las líneas de ayuda de emergencia (**Línea 113 opción 5** del MINSA o atención presencial en Bienestar UNSCH).";
    for (const item of catalogue) {
      const article = container
        .querySelector(`input[name="${item.code}"]`)!
        .closest("article")!;
      const terms = article.querySelector("[data-legal-terms]")!;
      const expected =
        item.code === ConsentCode.LLM_LIMITS
          ? item.contentMarkdown.replace(sentence, "")
          : item.contentMarkdown;
      // Every canonical block survives, with only Markdown delimiters removed.
      const blocks = expected.split("\n").filter((line) => line.trim());
      const rendered = Array.from(terms.querySelectorAll("h3, p, li"));
      expect(rendered.map((node) => node.textContent)).toEqual(
        blocks.map((line) =>
          line.replace(/^##\s+|^\d+\.\s+/g, "").replace(/\*\*/g, ""),
        ),
      );
      expect(terms.querySelectorAll("ol")).toHaveLength(1);
      expect(terms.querySelectorAll("li")).toHaveLength(
        item.code === ConsentCode.GENERAL_PRIVACY ? 4 : 3,
      );
      expect(terms.querySelector("strong")).not.toBeNull();
      const disclosure = article.querySelector("details")!;
      expect(disclosure).not.toHaveAttribute("open");
      expect(disclosure.querySelector("summary")).toHaveTextContent(
        "Ver términos íntegros",
      );
      expect(disclosure).toHaveTextContent(`Términos legales: ${item.title}`);
      expect(disclosure).toHaveTextContent(
        `${item.code} · Versión ${item.version}`,
      );
      expect(article).toHaveTextContent(item.description!);
      expect(terms.textContent).not.toMatch(/##|\*\*/);
    }
    expect(container).toHaveTextContent("No para situaciones de emergencia");
    expect(container).toHaveTextContent(
      "NO es un psicólogo, psiquiatra ni terapeuta humano",
    );
    expect(container).toHaveTextContent(
      "no emitirá recetas, diagnósticos ni terapias clínicas",
    );
    expect(container).not.toHaveTextContent(
      /Línea 113|te derivará de inmediato|atención presencial en Bienestar UNSCH/,
    );
    expect(container).not.toHaveTextContent(/48 horas|extremo a extremo/);
    expect(CANONICAL_CONSENT_VERSIONS[1].contentMarkdown).toContain(sentence);
  });

  it("uses the export's compact headers, same-row scope chips and native disclosures before independent choices", async () => {
    const { container } = render(<ConsentPage />);
    await screen.findAllByRole("checkbox");
    const titles = [
      "Privacidad y tratamiento de información",
      "Límites del copiloto de orientación",
      "Compartir mediante pase QR",
    ];
    const scopes = [
      "Para guardar autoevaluaciones",
      "Para usar el copiloto",
      "Voluntario · Para generar y compartir QR",
    ];
    const articles = Array.from(container.querySelectorAll("article"));
    articles.forEach((article, index) => {
      const heading = within(article).getByRole("heading", {
        name: titles[index],
      });
      expect(
        heading.parentElement!.parentElement!.parentElement,
      ).toContainElement(within(article).getByText(scopes[index]));
      expect(
        within(article).getByText(String(index + 1).padStart(2, "0")),
      ).toBeInTheDocument();
      const details = article.querySelector("details")!;
      const summary = details.firstElementChild!;
      expect(summary.tagName).toBe("SUMMARY");
      expect(details).not.toHaveAttribute("open");
      // Native summary owns browser keyboard activation; no custom reading gate.
      expect(summary).not.toHaveAttribute("tabindex", "-1");
      expect(
        details.compareDocumentPosition(article.querySelector("input")!) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(within(article).getByRole("checkbox")).toBeEnabled();
    });
    expect(
      screen.queryByText(/Simular estado|Ruta: \/consent|Fase 1/),
    ).not.toBeInTheDocument();
  });

  it("renders untrusted HTML and link targets as inert text without executing markup", async () => {
    const contentMarkdown =
      '## Términos\n\n**Importante:** <script>alert(1)</script> <img src=x onerror="alert(2)"> [enlace](javascript:alert(3))\n\n1. **Control:** conservar texto';
    vi.mocked(consentsApi.getCurrent).mockResolvedValue([
      { ...mockInitialConsents[0], contentMarkdown },
    ]);
    const { container } = render(<ConsentPage />);
    await screen.findByRole("checkbox");
    const terms = container.querySelector("[data-legal-terms]")!;
    expect(terms.querySelector("script, img, a")).toBeNull();
    expect(terms).toHaveTextContent("<script>alert(1)</script>");
    expect(terms).toHaveTextContent("[enlace](javascript:alert(3))");
    expect(terms.querySelector("strong")).toHaveTextContent("Importante:");
    expect(terms.querySelector("li")).toHaveTextContent(
      "Control: conservar texto",
    );
  });

  it("does not strip other clauses or differently worded emergency limitations", async () => {
    const contentMarkdown =
      "No para situaciones de emergencia. No sustituye atención médica. Tus datos no se comparten sin autorización.";
    vi.mocked(consentsApi.getCurrent).mockResolvedValue([
      { ...mockInitialConsents[1], contentMarkdown },
    ]);
    render(<ConsentPage />);
    expect(await screen.findByText(contentMarkdown)).toBeInTheDocument();
  });

  it("loads real terms without a demo fallback and allows retry and open resources after failure", async () => {
    vi.mocked(consentsApi.getCurrent).mockRejectedValueOnce(
      new Error("Offline"),
    );
    render(<ConsentPage />);
    expect(screen.getByRole("status")).toHaveTextContent(/cargando/i);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /no se pudieron cargar/i,
    );
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /continuar a recursos abiertos/i }),
    ).toHaveAttribute("href", "/dashboard/student");
    fireEvent.click(screen.getByRole("button", { name: /reintentar carga/i }));
    expect(await screen.findAllByRole("checkbox")).toHaveLength(3);
    expect(consentsApi.getCurrent).toHaveBeenCalledTimes(2);
  });

  it("treats an empty catalogue as unavailable instead of allowing acceptance", async () => {
    vi.mocked(consentsApi.getCurrent).mockResolvedValue([]);
    render(<ConsentPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /no se pudieron cargar/i,
    );
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(consentsApi.accept).not.toHaveBeenCalled();
  });

  it("keeps selections independent and submits the actual current version", async () => {
    vi.mocked(consentsApi.getCurrent).mockResolvedValue([
      { ...mockInitialConsents[0], version: "2.3" },
      mockInitialConsents[1],
      mockInitialConsents[2],
    ]);
    vi.mocked(consentsApi.accept).mockResolvedValue({
      consentCode: ConsentCode.GENERAL_PRIVACY,
      version: "2.3",
      status: "ACCEPTED",
      acceptedAt: "2026-09-01T12:00:00Z",
    });
    render(<ConsentPage />);
    const checkboxes = await screen.findAllByRole("checkbox");
    fireEvent.click(checkboxes[0]);
    expect(checkboxes[1]).not.toBeChecked();
    expect(checkboxes[2]).not.toBeChecked();
    expect(
      screen.getByText("1 de 3 módulos seleccionados"),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /aceptar y habilitar/i }),
    );
    expect(await screen.findByText(/✓ Aceptado/)).toHaveTextContent(
      new Date("2026-09-01T12:00:00Z").toLocaleDateString("es-PE"),
    );
    expect(consentsApi.accept).toHaveBeenCalledExactlyOnceWith({
      consentCode: ConsentCode.GENERAL_PRIVACY,
      version: "2.3",
    });
    expect(checkboxes[0]).toBeDisabled();
  });

  it("disables changes while saving and preserves confirmed partial acceptance for retry", async () => {
    let finish!: (
      value: Awaited<ReturnType<typeof consentsApi.accept>>,
    ) => void;
    vi.mocked(consentsApi.accept)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      )
      .mockRejectedValueOnce(new Error("No se pudo guardar el segundo módulo"));
    render(<ConsentPage />);
    const checkboxes = await screen.findAllByRole("checkbox");
    fireEvent.click(screen.getByRole("button", { name: /marcar todos/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /aceptar y habilitar/i }),
    );
    expect(screen.getByRole("button", { name: /guardando/i })).toBeDisabled();
    checkboxes.forEach((checkbox) => expect(checkbox).toBeDisabled());
    expect(
      screen.getByRole("button", { name: /marcar todos/i }),
    ).toBeDisabled();
    await act(async () => {
      finish({
        consentCode: ConsentCode.GENERAL_PRIVACY,
        version: "1.0",
        status: "ACCEPTED",
        acceptedAt: new Date(),
      });
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /segundo módulo/i,
    );
    expect(checkboxes[0]).toBeDisabled();
    expect(checkboxes[1]).toBeEnabled();
    expect(checkboxes[1]).toBeChecked();
    vi.mocked(consentsApi.accept).mockImplementation(
      async ({ consentCode, version }) => ({
        consentCode,
        version,
        status: "ACCEPTED",
        acceptedAt: new Date(),
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /aceptar y habilitar/i }),
    );
    expect(
      await screen.findByRole("button", { name: /consentimientos al día/i }),
    ).toBeDisabled();
    expect(consentsApi.accept).toHaveBeenCalledTimes(4);
    expect(consentsApi.accept).toHaveBeenNthCalledWith(3, {
      consentCode: ConsentCode.LLM_LIMITS,
      version: "1.0",
    });
  });

  it("does not mark a mismatched response version as accepted", async () => {
    vi.mocked(consentsApi.accept).mockResolvedValue({
      consentCode: ConsentCode.GENERAL_PRIVACY,
      version: "0.9",
      status: "ACCEPTED",
      acceptedAt: new Date(),
    });
    render(<ConsentPage />);
    const checkboxes = await screen.findAllByRole("checkbox");
    fireEvent.click(checkboxes[0]);
    fireEvent.click(
      screen.getByRole("button", { name: /aceptar y habilitar/i }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /versión vigente/i,
    );
    expect(checkboxes[0]).toBeEnabled();
    expect(screen.queryByText(/✓ Aceptado/)).not.toBeInTheDocument();
  });
});
