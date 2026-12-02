import { describe, expect, it, beforeEach, vi } from "vitest";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { AdminIncidentsService } from "./admin-incidents.service.js";
import {
  UserRole,
  type AuthenticatedUser,
  IncidentStatus,
  IncidentCategory,
  IncidentSeverity,
} from "@campusmente/contracts";

describe("AdminIncidentsService — Gestión de incidentes técnicos y alertas (CM-ADM-010 / S10 / RF-ADMIN-07, RNF-OBS-03, HU-ADMIN-05)", () => {
  let service: AdminIncidentsService;
  let inMemoryIncidents: Map<string, any>;
  let prismaMock: any;
  let auditServiceMock: any;

  const adminUser: AuthenticatedUser = {
    id: "admin-uuid-1",
    email: "admin@universidad.edu.pe",
    fullName: "Administrador Central",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
  };

  beforeEach(() => {
    inMemoryIncidents = new Map();

    prismaMock = {
      incident: {
        findMany: vi.fn(
          async ({ where }: { where?: Record<string, unknown> } = {}) => {
            let list = Array.from(inMemoryIncidents.values());
            if (where?.status) {
              list = list.filter((i) => i.status === where.status);
            }
            if (where?.category) {
              list = list.filter((i) => i.category === where.category);
            }
            if (where?.severity) {
              list = list.filter((i) => i.severity === where.severity);
            }
            return list.sort(
              (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
            );
          },
        ),
        findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
          return inMemoryIncidents.get(where.id) || null;
        }),
        findFirst: vi.fn(async ({ where }: { where: any }) => {
          for (const inc of inMemoryIncidents.values()) {
            let match = true;
            if (where.fingerprint && inc.fingerprint !== where.fingerprint) {
              match = false;
            }
            if (where.status?.not && inc.status === where.status.not) {
              match = false;
            }
            if (match) return inc;
          }
          return null;
        }),
        create: vi.fn(async ({ data }: { data: any }) => {
          const id = `inc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
          const created = {
            id,
            ...data,
          };
          inMemoryIncidents.set(id, created);
          return created;
        }),
        update: vi.fn(
          async ({ where, data }: { where: { id: string }; data: any }) => {
            const existing = inMemoryIncidents.get(where.id);
            if (!existing) return null;
            const updated = {
              ...existing,
              ...data,
            };
            inMemoryIncidents.set(where.id, updated);
            return updated;
          },
        ),
      },
    };

    auditServiceMock = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    service = new AdminIncidentsService(prismaMock, auditServiceMock);
  });

  describe("1. Creación de incidentes técnicos y exclusión de datos clínicos (S10, RF-ADMIN-07, RNF-OBS-03)", () => {
    it("crea un incidente técnico con categoría, severidad y estado OPEN conservando autor y tiempos", async () => {
      const payload = {
        title: "Timeout recurrente en llamada a Gemini 2.0 Flash",
        description: "Latencia excedió 5000ms durante 10 peticiones seguidas",
        category: IncidentCategory.LLM,
        severity: IncidentSeverity.HIGH,
        assignedToUserId: "devops-uuid-1",
      };

      const result = await service.createIncident(payload, { user: adminUser });

      expect(result.id).toBeDefined();
      expect(result.title).toBe(payload.title);
      expect(result.category).toBe(IncidentCategory.LLM);
      expect(result.severity).toBe(IncidentSeverity.HIGH);
      expect(result.status).toBe(IncidentStatus.OPEN);
      expect(result.reportedByUserId).toBe(adminUser.id);
      expect(result.assignedToUserId).toBe("devops-uuid-1");
      expect(result.occurrenceCount).toBe(1);
      expect(result.createdAt).toBeDefined();
      expect(result.resolvedAt).toBeNull();

      expect(auditServiceMock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "INCIDENT_CREATED",
          entityType: "Incident",
          entityId: result.id,
          outcome: "SUCCESS",
        }),
      );
    });

    it("rechaza terminantemente payloads de incidentes con datos o términos de salud clínica (Spec S10)", async () => {
      const payloadWithClinicalData = {
        title: "Falla de validación en formulario",
        description:
          "El estudiante reportó puntuación alta en phq9 y sintomas de depresion",
        category: IncidentCategory.DATA,
        severity: IncidentSeverity.MEDIUM,
      };

      await expect(
        service.createIncident(payloadWithClinicalData, { user: adminUser }),
      ).rejects.toThrow(BadRequestException);
      expect(inMemoryIncidents.size).toBe(0);
      expect(auditServiceMock.record).not.toHaveBeenCalled();
    });

    it("rechaza terminantemente payloads que incluyan secretos técnicos", async () => {
      const payloadWithSecret = {
        title: "Error de conexión a la base de datos",
        description: "Fallo autenticación con passwordHash secreto en postgres",
        category: IncidentCategory.AVAILABILITY,
        severity: IncidentSeverity.CRITICAL,
      };

      await expect(
        service.createIncident(payloadWithSecret, { user: adminUser }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("2. Deduplicación de alertas técnicas por fingerprint (RNF-OBS-03/CA-01, HU-ADMIN-05)", () => {
    it("deduplica alertas técnicas recurrentes incrementando occurrenceCount sin crear registros duplicados", async () => {
      const alertFingerprint = "sec-idor-attempt-fingerprint-001";
      const firstAlert = {
        title: "Intento sospechoso IDOR detectado en API",
        description: "IP remota intentó acceder a recurso ajeno",
        category: IncidentCategory.SECURITY,
        severity: IncidentSeverity.MEDIUM,
        fingerprint: alertFingerprint,
      };

      const firstResult = await service.createIncident(firstAlert, {
        user: adminUser,
      });
      expect(firstResult.occurrenceCount).toBe(1);
      expect(inMemoryIncidents.size).toBe(1);

      // Segunda ocurrencia de la misma alerta técnica
      const secondResult = await service.createIncident(firstAlert, {
        user: adminUser,
      });
      expect(secondResult.id).toBe(firstResult.id);
      expect(secondResult.occurrenceCount).toBe(2);
      expect(inMemoryIncidents.size).toBe(1); // No duplicado

      expect(auditServiceMock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "INCIDENT_ALERT_OCCURRENCE",
          entityId: firstResult.id,
          metadata: expect.objectContaining({
            occurrenceCount: 2,
            fingerprint: alertFingerprint,
          }),
        }),
      );
    });

    it("eleva la severidad a CRITICAL si una alerta recurrente llega con severidad crítica", async () => {
      const fingerprint = "gemini-quota-exceeded-002";
      const initialAlert = {
        title: "Cuota de Gemini próxima al límite",
        category: IncidentCategory.LLM,
        severity: IncidentSeverity.LOW,
        fingerprint,
      };

      const created = await service.createIncident(initialAlert, {
        user: adminUser,
      });
      expect(created.severity).toBe(IncidentSeverity.LOW);

      const criticalAlert = {
        title: "Cuota de Gemini completamente agotada",
        category: IncidentCategory.LLM,
        severity: IncidentSeverity.CRITICAL,
        fingerprint,
      };

      const updated = await service.createIncident(criticalAlert, {
        user: adminUser,
      });
      expect(updated.id).toBe(created.id);
      expect(updated.severity).toBe(IncidentSeverity.CRITICAL);
      expect(updated.occurrenceCount).toBe(2);
    });
  });

  describe("3. Ciclo de estados, cierre con resolución y trazabilidad (Spec S10, RF-ADMIN-07, HU-ADMIN-05/CA-02)", () => {
    it("permite transición OPEN -> IN_REVIEW -> MITIGATED -> CLOSED con asignación y tiempos conservados", async () => {
      // 1. Crear incidente
      const created = await service.createIncident(
        {
          title: "Elevada latencia en consultas a base de datos",
          category: IncidentCategory.AVAILABILITY,
          severity: IncidentSeverity.HIGH,
        },
        { user: adminUser },
      );

      const initialCreatedAt = created.createdAt;

      // 2. Asignar y pasar a IN_REVIEW
      const inReview = await service.updateIncident(
        created.id,
        {
          status: IncidentStatus.IN_REVIEW,
          assignedToUserId: "dev-lead-uuid-2",
        },
        { user: adminUser },
      );
      expect(inReview.status).toBe(IncidentStatus.IN_REVIEW);
      expect(inReview.assignedToUserId).toBe("dev-lead-uuid-2");
      expect(inReview.createdAt).toBe(initialCreatedAt); // Conservado

      // 3. Mitigar
      const mitigated = await service.updateIncident(
        created.id,
        {
          status: IncidentStatus.MITIGATED,
        },
        { user: adminUser },
      );
      expect(mitigated.status).toBe(IncidentStatus.MITIGATED);
      expect(mitigated.createdAt).toBe(initialCreatedAt);

      // 4. Cerrar con resolución obligatoria (HU-ADMIN-05/CA-02)
      const resolution =
        "Se ajustó el pool de conexiones en PgBouncer y se añadió índice en tabla de auditoría";
      const closed = await service.updateIncident(
        created.id,
        {
          status: IncidentStatus.CLOSED,
          resolutionSummary: resolution,
        },
        { user: adminUser },
      );

      expect(closed.status).toBe(IncidentStatus.CLOSED);
      expect(closed.resolutionSummary).toBe(resolution);
      expect(closed.resolvedAt).toBeDefined();
      expect(closed.createdAt).toBe(initialCreatedAt);

      expect(auditServiceMock.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "INCIDENT_CLOSED",
          entityId: created.id,
          metadata: expect.objectContaining({
            newStatus: IncidentStatus.CLOSED,
            resolutionSummary: resolution,
          }),
        }),
      );
    });

    it("rechaza cerrar incidente si falta el resumen de resolución técnica (HU-ADMIN-05/CA-02)", async () => {
      const created = await service.createIncident(
        {
          title: "Falla de red en webhook",
          category: IncidentCategory.AVAILABILITY,
          severity: IncidentSeverity.LOW,
        },
        { user: adminUser },
      );

      await expect(
        service.updateIncident(
          created.id,
          { status: IncidentStatus.CLOSED },
          { user: adminUser },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("rechaza transiciones inválidas desde CLOSED", async () => {
      const created = await service.createIncident(
        {
          title: "Falla menor de CSS o assets",
          category: IncidentCategory.OTHER,
          severity: IncidentSeverity.LOW,
        },
        { user: adminUser },
      );

      await service.updateIncident(
        created.id,
        {
          status: IncidentStatus.CLOSED,
          resolutionSummary: "Archivos estáticos regenerados y purgados en CDN",
        },
        { user: adminUser },
      );

      // Intentar pasar de CLOSED a IN_REVIEW debe ser rechazado
      await expect(
        service.updateIncident(
          created.id,
          { status: IncidentStatus.IN_REVIEW },
          { user: adminUser },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("lanza NotFoundException al consultar o actualizar incidente inexistente", async () => {
      await expect(service.getIncidentById("no-existente-123")).rejects.toThrow(
        NotFoundException,
      );
      await expect(
        service.updateIncident(
          "no-existente-123",
          { severity: IncidentSeverity.LOW },
          { user: adminUser },
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("4. Consulta y filtrado de incidentes técnicos (GET /admin/incidents)", () => {
    it("filtra incidentes por estado, categoría y severidad", async () => {
      await service.createIncident(
        {
          title: "Alerta 1 - Seguridad",
          category: IncidentCategory.SECURITY,
          severity: IncidentSeverity.HIGH,
        },
        { user: adminUser },
      );

      await service.createIncident(
        {
          title: "Alerta 2 - LLM",
          category: IncidentCategory.LLM,
          severity: IncidentSeverity.CRITICAL,
        },
        { user: adminUser },
      );

      const all = await service.listIncidents();
      expect(all.length).toBe(2);

      const securityOnly = await service.listIncidents({
        category: IncidentCategory.SECURITY,
      });
      expect(securityOnly.length).toBe(1);
      expect(securityOnly[0].title).toBe("Alerta 1 - Seguridad");

      const criticalOnly = await service.listIncidents({
        severity: IncidentSeverity.CRITICAL,
      });
      expect(criticalOnly.length).toBe(1);
      expect(criticalOnly[0].title).toBe("Alerta 2 - LLM");
    });
  });
});
