import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import HomePage from "./page";

describe("HomePage", () => {
  it("preserves clinical limitations and navigation without emergency contact messaging", () => {
    const { container } = render(<HomePage />);
    expect(
      screen.getByRole("heading", { name: /un espacio seguro/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /no realiza diagnósticos clínicos, no prescribe tratamientos ni reemplaza/i,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /iniciar sesión/i }),
    ).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: /crear cuenta/i })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(
      screen.getByText(/no almacena información clínica sin consentimiento/i),
    ).toBeInTheDocument();
    expect(container).not.toHaveTextContent(
      /ayuda inmediata|riesgo o emergencia|línea 113/i,
    );
    expect(container.querySelector('a[href^="tel:"]')).toBeNull();
  });
});
