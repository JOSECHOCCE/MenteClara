import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CampusMente — Detección temprana y orientación psicológica UNSCH",
  description:
    "Sistema web de detección temprana orientativa y preparación para el servicio presencial de psicología de la Universidad Nacional de San Cristóbal de Huamanga.",
  viewport: "width=device-width, initial-scale=1",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="antialiased bg-slate-50 text-slate-900 min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
