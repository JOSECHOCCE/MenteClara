import { describe, expect, it, vi, beforeEach } from "vitest";
import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AdminIncidentsController } from "./admin-incidents.controller.js";
import { RolesGuard } from "../common/security/guards/roles.guard.js";
import {
  UserRole,
  type AuthenticatedUser,
  IncidentStatus,
  IncidentCategory,
  IncidentSeverity,
} from "@campusmente/contracts";

describe("AdminIncidentsController — Controlador de incidentes y RBAC (CM-ADM-010 / S10)", () => {
  let incidentsServiceMock: any;
  let controller: AdminIncidentsController;
  let rolesGuard: RolesGuard;
  let reflectorMock: Reflector;

  const adminUser: AuthenticatedUser = {
    id: "admin-uuid-1",
    email: "admin@universidad.edu.pe",
    fullName: "Administrador Central",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
  };

  const psychologistUser: AuthenticatedUser = {
    id: "psy-uuid-1",
    email: "psicologo@universidad.edu.pe",
    fullName: "Psicólogo Colegiado",
    role: UserRole.PSYCHOLOGIST,
    roles: [UserRole.PSYCHOLOGIST],
  };

  const mockIncident = {
    id: "inc-123",
    title: "Latencia elevada en API",
    description: "Timeout en Gemini",
    category: IncidentCategory.LLM,
    severity: IncidentSeverity.HIGH,
    status: IncidentStatus.OPEN,
    reportedByUserId: adminUser.id,
    assignedToUserId: null,
    fingerprint: null,
    occurrenceCount: 1,
    lastOccurredAt: "2026-11-04T12:00:00.000Z",
    resolutionSummary: null,
    resolvedAt: null,
    createdAt: "2026-11-04T12:00:00.000Z",
    updatedAt: "2026-11-04T12:00:00.000Z",
  };

  beforeEach(() => {
    incidentsServiceMock = {
      listIncidents: vi.fn(async () => [mockIncident]),
      getIncidentById: vi.fn(async (id: string) => ({ ...mockIncident, id })),
      createIncident: vi.fn(async (body: any, ctx: any) => ({
        ...mockIncident,
        title: body.title,
        category: body.category,
        reportedByUserId: ctx.user.id,
      })),
      updateIncident: vi.fn(async (id: string, body: any) => ({
        ...mockIncident,
        id,
        status: body.status || mockIncident.status,
        resolutionSummary: body.resolutionSummary || null,
      })),
    };

    controller = new AdminIncidentsController(incidentsServiceMock);

    reflectorMock = {
      getAllAndOverride: vi.fn((key: string) => {
        if (key === "roles") {
          return [UserRole.ADMIN];
        }
        return undefined;
      }),
    } as unknown as Reflector;

    rolesGuard = new RolesGuard(reflectorMock);
  });

  function createMockExecutionContext(
    user: AuthenticatedUser,
  ): ExecutionContext {
    const request = { user };
    return {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => ({}),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;
  }

  describe("1. Control de Acceso RBAC (RF-ADMIN-07, DOC-10 §16.7 - 16.9)", () => {
    it("permite acceso al rol ADMIN a los endpoints de incidentes", () => {
      const context = createMockExecutionContext(adminUser);
      const canActivate = rolesGuard.canActivate(context);
      expect(canActivate).toBe(true);
    });

    it("deniega acceso a roles no autorizados (PSYCHOLOGIST / STUDENT) a endpoints de incidentes", () => {
      const context = createMockExecutionContext(psychologistUser);
      expect(() => rolesGuard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe("2. Endpoints del Controlador (GET, POST, PATCH)", () => {
    it("GET /admin/incidents retorna listado de incidentes", async () => {
      const result = await controller.listIncidents({});
      expect(result).toHaveLength(1);
      expect(incidentsServiceMock.listIncidents).toHaveBeenCalledWith({});
    });

    it("GET /admin/incidents/:id retorna un incidente por ID", async () => {
      const result = await controller.getIncidentById("inc-123");
      expect(result.id).toBe("inc-123");
      expect(incidentsServiceMock.getIncidentById).toHaveBeenCalledWith(
        "inc-123",
      );
    });

    it("POST /admin/incidents crea incidente con usuario autenticado", async () => {
      const payload = {
        title: "Pico de prompt injection bloqueado",
        category: IncidentCategory.SECURITY,
        severity: IncidentSeverity.CRITICAL,
      };

      const result = await controller.createIncident(payload, adminUser);
      expect(result.title).toBe(payload.title);
      expect(incidentsServiceMock.createIncident).toHaveBeenCalledWith(
        payload,
        { user: adminUser },
      );
    });

    it("PATCH /admin/incidents/:id actualiza estado y resolución", async () => {
      const updatePayload = {
        status: IncidentStatus.CLOSED,
        resolutionSummary: "Reglas de firewall y rate limiting actualizadas",
      };

      const result = await controller.updateIncident(
        "inc-123",
        updatePayload,
        adminUser,
      );
      expect(result.status).toBe(IncidentStatus.CLOSED);
      expect(incidentsServiceMock.updateIncident).toHaveBeenCalledWith(
        "inc-123",
        updatePayload,
        { user: adminUser },
      );
    });
  });
});
