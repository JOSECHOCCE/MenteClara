import React from "react";
import {
  sanitizeHtmlContent,
  sanitizeMarkdownText,
  CANONICAL_MAINTENANCE_CLINICAL_NOTICE,
  CANONICAL_EMERGENCY_CONTACTS,
  type EmergencyContact,
} from "@campusmente/contracts";

/**
 * Tokens de diseño base de CampusMente (WCAG 2.1 AA)
 * Tonos cálidos y tranquilos (Teal, Slate, Amber, Rose para crisis)
 */
export const tokens = {
  colors: {
    primary: {
      50: "#f0fdfa",
      100: "#ccfbf1",
      500: "#14b8a6",
      600: "#0d9488",
      700: "#0f766e",
      900: "#134e4a",
    },
    neutral: {
      50: "#f8fafc",
      100: "#f1f5f9",
      200: "#e2e8f0",
      500: "#64748b",
      700: "#334155",
      900: "#0f172a",
    },
    // Rojo reservado estrictamente para Crisis o Alertas Críticas (ADR-003)
    crisis: {
      50: "#fff1f2",
      100: "#ffe4e6",
      600: "#e11d48",
      700: "#be123c",
      900: "#881337",
    },
    warning: {
      50: "#fffbeb",
      500: "#f59e0b",
      700: "#b45309",
    },
  },
  radius: {
    sm: "0.25rem",
    md: "0.5rem",
    lg: "0.75rem",
    full: "9999px",
  },
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "crisis" | "outline";
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = "primary",
  isLoading = false,
  children,
  className = "",
  disabled,
  ...props
}) => {
  const baseClasses =
    "inline-flex items-center justify-center font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none px-4 py-2 rounded-lg text-sm";

  let variantClasses = "";
  switch (variant) {
    case "crisis":
      variantClasses =
        "bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-600 shadow-sm";
      break;
    case "secondary":
      variantClasses =
        "bg-slate-100 text-slate-900 hover:bg-slate-200 focus-visible:ring-slate-500";
      break;
    case "outline":
      variantClasses =
        "border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 focus-visible:ring-teal-500";
      break;
    case "primary":
    default:
      variantClasses =
        "bg-teal-600 text-white hover:bg-teal-700 focus-visible:ring-teal-500 shadow-sm";
      break;
  }

  return (
    <button
      className={`${baseClasses} ${variantClasses} ${className}`}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="flex items-center gap-2">
          <span
            className="animate-spin inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full"
            aria-hidden="true"
          />
          <span>Cargando...</span>
        </span>
      ) : (
        children
      )}
    </button>
  );
};

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
}

export const Input: React.FC<InputProps> = ({
  id,
  label,
  error,
  helperText,
  required,
  className = "",
  ...props
}) => {
  const inputId = id || React.useId();
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  return (
    <div className="flex flex-col gap-1 w-full text-left">
      <label
        htmlFor={inputId}
        className="text-sm font-medium text-slate-800 flex items-center gap-1"
      >
        {label}
        {required && (
          <span className="text-rose-500 font-bold" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <input
        id={inputId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : helperText ? helperId : undefined}
        className={`px-3 py-2 border rounded-lg text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-offset-1 transition-all ${
          error
            ? "border-rose-500 focus:ring-rose-500 focus:border-rose-500"
            : "border-slate-300 focus:ring-teal-500 focus:border-teal-500"
        } ${className}`}
        {...props}
      />
      {error && (
        <span
          id={errorId}
          className="text-xs text-rose-600 mt-0.5 font-medium"
          role="alert"
        >
          {error}
        </span>
      )}
      {!error && helperText && (
        <span id={helperId} className="text-xs text-slate-500 mt-0.5">
          {helperText}
        </span>
      )}
    </div>
  );
};

export interface AlertProps {
  variant?: "info" | "warning" | "crisis" | "success";
  title?: string;
  children: React.ReactNode;
}

export const Alert: React.FC<AlertProps> = ({
  variant = "info",
  title,
  children,
}) => {
  let styleClasses = "";
  let role = "status";

  switch (variant) {
    case "crisis":
      styleClasses = "bg-rose-50 border-rose-300 text-rose-900";
      role = "alert";
      break;
    case "warning":
      styleClasses = "bg-amber-50 border-amber-300 text-amber-900";
      break;
    case "success":
      styleClasses = "bg-teal-50 border-teal-300 text-teal-900";
      break;
    case "info":
    default:
      styleClasses = "bg-blue-50 border-blue-300 text-blue-900";
      break;
  }

  return (
    <div
      role={role}
      className={`border rounded-lg p-4 text-sm flex flex-col gap-1 ${styleClasses}`}
    >
      {title && <h3 className="font-semibold text-base">{title}</h3>}
      <div>{children}</div>
    </div>
  );
};

export interface CardProps {
  /** Optional card title displayed as a heading */
  title?: string;
  /** Card content */
  children: React.ReactNode;
  /** Additional CSS classes */
  className?: string;
  /** Optional footer content */
  footer?: React.ReactNode;
}

/**
 * Card — Contenedor visual accesible con borde de contraste ≥ 3:1 (WCAG AA).
 * Usa <article> como elemento semántico por defecto.
 */
export const Card: React.FC<CardProps> = ({
  title,
  children,
  className = "",
  footer,
}) => {
  return (
    <article
      className={`bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden ${className}`}
    >
      <div className="p-6 flex flex-col gap-3">
        {title && <h3 className="text-lg font-bold text-slate-900">{title}</h3>}
        <div className="text-sm text-slate-600 leading-relaxed">{children}</div>
      </div>
      {footer && (
        <div className="border-t border-slate-200 px-6 py-3 bg-slate-50 text-sm">
          {footer}
        </div>
      )}
    </article>
  );
};

// ------------------------------------------------------------------------------
// Sanitización de Renderizado Seguro (CM-SEC-007 / RNF-SEC-07/CA-02)
// ------------------------------------------------------------------------------

export interface SafeHtmlProps {
  /** Cadena HTML a renderizar de forma segura */
  html: string;
  /** Clases CSS adicionales */
  className?: string;
  /** Etiqueta contenedora personalizada */
  tag?: React.ElementType;
}

/**
 * SafeHtml — Renderiza contenido HTML sanitizado neutralizando scripts,
 * manejadores de eventos y elementos que puedan inducir vulnerabilidades XSS.
 */
export const SafeHtml: React.FC<SafeHtmlProps> = ({
  html,
  className = "",
  tag: Tag = "div",
}) => {
  const sanitized = React.useMemo(() => sanitizeHtmlContent(html), [html]);
  const Component = Tag as React.ElementType;
  return (
    <Component
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  );
};

export interface SafeMarkdownProps {
  /** Contenido en formato Markdown */
  content: string;
  /** Clases CSS adicionales */
  className?: string;
}

/**
 * Convierte Markdown básico a HTML seguro sanitizado
 */
export function parseMarkdownToHtml(markdown: string): string {
  if (!markdown) return "";
  // 1. Sanitizar previamente fragmentos HTML crudos
  let clean = sanitizeMarkdownText(markdown);

  // 2. Procesar encabezados
  clean = clean.replace(/^### (.*$)/gim, "<h3>$1</h3>");
  clean = clean.replace(/^## (.*$)/gim, "<h2>$1</h2>");
  clean = clean.replace(/^# (.*$)/gim, "<h1>$1</h1>");

  // 3. Negrita y cursiva
  clean = clean.replace(/\*\*(.*?)\*\*/gim, "<strong>$1</strong>");
  clean = clean.replace(/\*(.*?)\*/gim, "<em>$1</em>");

  // 4. Enlaces [texto](url)
  clean = clean.replace(/\[([^\]]+)\]\(([^)]+)\)/gim, (_match, text, url) => {
    const trimmed = url.trim();
    const cleanUrl = /^(javascript|vbscript|data\s*:)/i.test(trimmed)
      ? "#"
      : trimmed;
    return `<a href="${cleanUrl}" rel="noopener noreferrer">${text}</a>`;
  });

  // 5. Listas no ordenadas (- item o * item)
  const lines = clean.split("\n");
  let inList = false;
  const processedLines: string[] = [];

  for (const line of lines) {
    const listMatch = line.match(/^[\*\-]\s+(.*)$/);
    if (listMatch) {
      if (!inList) {
        processedLines.push("<ul>");
        inList = true;
      }
      processedLines.push(`<li>${listMatch[1]}</li>`);
    } else {
      if (inList) {
        processedLines.push("</ul>");
        inList = false;
      }
      processedLines.push(line);
    }
  }
  if (inList) {
    processedLines.push("</ul>");
  }

  clean = processedLines.join("\n");

  // 6. Sanitizar una vez más el resultado final
  return sanitizeHtmlContent(clean);
}

/**
 * SafeMarkdown — Renderiza texto en formato Markdown de manera segura,
 * procesando encabezados, énfasis, listas y enlaces con protección anti-XSS.
 */
export const SafeMarkdown: React.FC<SafeMarkdownProps> = ({
  content,
  className = "",
}) => {
  const html = React.useMemo(() => parseMarkdownToHtml(content), [content]);
  return (
    <div
      className={`prose prose-slate max-w-none ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

// ------------------------------------------------------------------------------
// Indicador de Procedencia y Transparencia de IA (CM-QAL-007 / Spec S7 / RNF-EXP-02)
// ------------------------------------------------------------------------------

export type ProvenanceMode = "LOCAL" | "MOCK" | "GEMINI" | "FALLBACK";

export interface ProvenanceBadgeProps {
  mode: ProvenanceMode;
  modelName?: string;
  showDisclaimer?: boolean;
  className?: string;
}

/**
 * ProvenanceBadge — Permite al usuario distinguir claramente entre resultados
 * calculados por reglas locales deterministas, mocks sintéticos y respuestas generadas por Gemini.
 */
export const ProvenanceBadge: React.FC<ProvenanceBadgeProps> = ({
  mode,
  modelName,
  showDisclaimer = true,
  className = "",
}) => {
  let badgeLabel = "";
  let badgeColor = "";
  let badgeDescription = "";

  switch (mode) {
    case "LOCAL":
      badgeLabel = "Reglas Locales Deterministas";
      badgeColor = "bg-slate-100 text-slate-800 border-slate-300";
      badgeDescription =
        "Resultado calculado mediante reglas psicométricas estandarizadas en el servidor, sin intervención de modelos generativos.";
      break;
    case "MOCK":
      badgeLabel = "Entorno de Prueba (Mock Sintético)";
      badgeColor = "bg-amber-50 text-amber-900 border-amber-300";
      badgeDescription =
        "Respuesta predeterminada sintética generada exclusivamente para verificación y pruebas.";
      break;
    case "GEMINI":
      badgeLabel = modelName
        ? `Asistido por IA (${modelName})`
        : "Asistido por IA (Google Gemini)";
      badgeColor = "bg-teal-50 text-teal-900 border-teal-300";
      badgeDescription =
        "Orientación psicoeducativa generada por inteligencia artificial. No sustituye la atención especializada de un profesional.";
      break;
    case "FALLBACK":
    default:
      badgeLabel = "Respuesta Segura de Contingencia";
      badgeColor = "bg-blue-50 text-blue-900 border-blue-300";
      badgeDescription =
        "Mensaje institucional predefinido ante indisponibilidad temporal del proveedor generativo.";
      break;
  }

  return (
    <div
      role="region"
      aria-label="Información de procedencia del contenido"
      className={`inline-flex flex-col gap-1 text-xs p-2.5 rounded-lg border ${badgeColor} ${className}`}
    >
      <div className="flex items-center gap-1.5 font-semibold">
        <span
          className="inline-block w-2 h-2 rounded-full bg-current opacity-75"
          aria-hidden="true"
        />
        <span>{badgeLabel}</span>
      </div>
      {showDisclaimer && (
        <p className="text-[11px] opacity-90 leading-tight">
          {badgeDescription}
        </p>
      )}
    </div>
  );
};

// ------------------------------------------------------------------------------
// Aviso de Mantenimiento Controlado y Distinción Clínica (CM-QAL-008 / S8 / RNF-DISP-07)
// ------------------------------------------------------------------------------

export interface MaintenanceNoticeProps {
  title?: string;
  message?: string;
  clinicalNotice?: string;
  emergencyContacts?: readonly EmergencyContact[];
  estimatedRestoration?: string;
  className?: string;
}

/**
 * MaintenanceNotice — Presenta el estado de mantenimiento programado de la plataforma
 * asegurando explícitamente que no se confunda con un alta o cierre clínico (Spec S8 / RNF-RES-05),
 * y preservando canales de emergencia inmutables (Línea 113 MINSA).
 */
export const MaintenanceNotice: React.FC<MaintenanceNoticeProps> = ({
  title = "Mantenimiento Técnico Programado",
  message = "Estamos realizando labores de optimización y mantenimiento en nuestros servidores para brindarte una mejor experiencia.",
  clinicalNotice = CANONICAL_MAINTENANCE_CLINICAL_NOTICE,
  emergencyContacts = CANONICAL_EMERGENCY_CONTACTS,
  estimatedRestoration,
  className = "",
}) => {
  return (
    <section
      role="status"
      aria-live="polite"
      className={`p-6 bg-slate-50 border border-slate-200 rounded-xl max-w-2xl mx-auto shadow-sm text-slate-800 ${className}`}
    >
      <div className="flex items-center gap-3 mb-4">
        <span
          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-amber-100 text-amber-800 font-bold"
          aria-hidden="true"
        >
          ⚙️
        </span>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          {title}
        </h2>
      </div>

      <p className="text-sm text-slate-600 mb-4 leading-relaxed">{message}</p>

      {estimatedRestoration && (
        <div className="mb-4 text-xs font-medium text-slate-500 bg-slate-100 p-2.5 rounded-lg border border-slate-200">
          <strong>Tiempo estimado de restablecimiento:</strong>{" "}
          {estimatedRestoration}
        </div>
      )}

      {/* Aclaración clínica obligatoria: NUNCA confundir mantenimiento con cierre clínico */}
      <div
        role="note"
        aria-label="Aclaración sobre tu proceso de atención"
        className="mb-6 p-4 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 text-sm leading-relaxed"
      >
        <div className="flex items-start gap-2">
          <span className="font-semibold text-teal-950">Aviso importante:</span>
          <p>{clinicalNotice}</p>
        </div>
      </div>

      {/* Canales oficiales estáticos de emergencia accesibles durante la ventana */}
      <div className="pt-4 border-t border-slate-200">
        <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
          Canales de emergencia y auxilio inmediato (24/7)
        </h3>
        <ul className="space-y-2 text-xs">
          {emergencyContacts.slice(0, 3).map((contact, idx) => (
            <li
              key={contact.id || idx}
              className="flex justify-between items-center py-1 border-b border-slate-100 last:border-b-0"
            >
              <span className="font-medium text-slate-800">{contact.name}</span>
              <a
                href={`tel:${contact.phone}`}
                className="font-bold text-teal-700 hover:underline px-2 py-0.5 bg-teal-50 rounded border border-teal-200"
              >
                {contact.phone}{" "}
                {contact.secondaryPhone ? `(${contact.secondaryPhone})` : ""}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};
