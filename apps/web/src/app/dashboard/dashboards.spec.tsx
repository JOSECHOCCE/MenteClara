import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import StudentDashboardPage from "./student/page";
import PsychologistDashboardPage from "./psychologist/page";
import AdminDashboardPage from "./admin/page";
import DashboardLayout from "./layout";
import * as authContext from "@/lib/auth-context";
import { UserRole, AccountStatus } from "@campusmente/contracts";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  usePathname: () => "/dashboard",
}));

describe("Dashboards por Rol y Layout (CM-IDN-004 / RNF-SEC-01 / ADR-003)", () => {
  const mockLogout = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("StudentDashboardPage", () => {
    it("renderiza saludo al estudiante y módulos de orientación sin contactos de crisis", () => {
      vi.spyOn(authContext, "useAuth").mockReturnValue({
        user: {
          id: "u-s1",
          email: "estudiante@unsch.edu.pe",
          roles: [UserRole.STUDENT],
          status: AccountStatus.ACTIVE,
          fullName: "María Huamán",
        },
        isLoading: false,
        error: null,
        login: vi.fn(),
        register: vi.fn(),
        logout: mockLogout,
        refreshUser: vi.fn(),
      });

      render(<StudentDashboardPage />);

      expect(
        screen.getByRole("heading", { name: /hola, maría huamán/i }),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/línea 113|apoyo urgente/i),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("region", { name: /asistencia de emergencia/i }),
      ).not.toBeInTheDocument();
      expect(document.querySelector('a[href^="tel:"]')).toBeNull();
      expect(
        screen.getByText(/autoevaluación de bienestar/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/preparar visita al consultorio/i),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/consentimientos y privacidad/i),
      ).toBeInTheDocument();
    });
  });

  describe("PsychologistDashboardPage", () => {
    it("renderiza bienvenida profesional y banner de secreto profesional", () => {
      vi.spyOn(authContext, "useAuth").mockReturnValue({
        user: {
          id: "u-p1",
          email: "psicologo@unsch.edu.pe",
          roles: [UserRole.PSYCHOLOGIST],
          status: AccountStatus.ACTIVE,
          fullName: "Carlos Mendoza",
        },
        isLoading: false,
        error: null,
        login: vi.fn(),
        register: vi.fn(),
        logout: mockLogout,
        refreshUser: vi.fn(),
      });

      render(<PsychologistDashboardPage />);

      expect(
        screen.getByRole("heading", {
          name: /bienvenido\(a\), lic\. carlos mendoza/i,
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/secreto profesional y deontología médica/i),
      ).toBeInTheDocument();
      expect(screen.getByText(/pases y derivaciones/i)).toBeInTheDocument();
      expect(
        screen.getByText(/notas clínicas protegidas/i),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/contacto proactivo|o crisis/i),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText(/indicadores de afectación severa/i),
      ).toBeInTheDocument();
      expect(document.querySelector('a[href^="tel:"]')).toBeNull();
    });
  });

  describe("AdminDashboardPage", () => {
    it("renderiza banner crítico de Aislamiento Clínico Garantizado (RNF-SEC-01 / CM-SEC-001)", () => {
      vi.spyOn(authContext, "useAuth").mockReturnValue({
        user: {
          id: "u-a1",
          email: "admin@unsch.edu.pe",
          roles: [UserRole.ADMIN],
          status: AccountStatus.ACTIVE,
          fullName: "Administrador Central",
        },
        isLoading: false,
        error: null,
        login: vi.fn(),
        register: vi.fn(),
        logout: mockLogout,
        refreshUser: vi.fn(),
      });

      render(<AdminDashboardPage />);

      expect(
        screen.getByRole("heading", { name: /administración del sistema/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /aislamiento clínico garantizado por arquitectura \(rnf-sec-01 \/ cm-sec-001\)/i,
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /el rol de administrador no posee facultades ni acceso a respuestas de autoevaluación/i,
        ),
      ).toBeInTheDocument();
      expect(screen.getByText(/usuarios y estados/i)).toBeInTheDocument();
      expect(screen.getByText(/auditoría de seguridad/i)).toBeInTheDocument();
    });
  });

  describe("DashboardLayout", () => {
    it("renderiza badge del rol, nombre de usuario y botón de logout funcional", async () => {
      vi.spyOn(authContext, "useAuth").mockReturnValue({
        user: {
          id: "u-s1",
          email: "estudiante@unsch.edu.pe",
          roles: [UserRole.STUDENT],
          status: AccountStatus.ACTIVE,
          fullName: "Estudiante Prueba",
        },
        isLoading: false,
        error: null,
        login: vi.fn(),
        register: vi.fn(),
        logout: mockLogout,
        refreshUser: vi.fn(),
      });

      render(
        <DashboardLayout>
          <div>Contenido de Prueba</div>
        </DashboardLayout>,
      );

      expect(screen.getByText(/estudiante prueba/i)).toBeInTheDocument();
      expect(
        screen.getByLabelText(/rol activo: estudiante/i),
      ).toBeInTheDocument();
      expect(screen.getByText("Contenido de Prueba")).toBeInTheDocument();

      const logoutBtn = screen.getByRole("button", { name: /cerrar sesión/i });
      fireEvent.click(logoutBtn);

      expect(mockLogout).toHaveBeenCalledTimes(1);
    });
  });
});
