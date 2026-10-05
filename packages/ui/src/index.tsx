import React from "react";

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
