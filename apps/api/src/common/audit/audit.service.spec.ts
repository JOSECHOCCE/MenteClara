import { describe, it, expect, vi, beforeEach } from "vitest";
import { AuditService, AuditImmutabilityError } from "./audit.service.js";
import { PrismaService } from "../../infrastructure/prisma/prisma.service.js";
import { AuditAction, AuditOutcome, UserRole } from "@campusmente/contracts";

describe("AuditService (CM-SEC-004 / RNF-AUD-01, RNF-AUD-02)", () => {
  let auditService: AuditService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      auditEvent: {
        create: vi.fn().mockImplementation(async ({ data }) => ({
          id: "audit-uuid-1234",
          ...data,
          createdAt: new Date(),
        })),
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    };

    auditService = new AuditService(mockPrisma as unknown as PrismaService);
  });

  it("debe registrar un evento de auditoría crítico de forma append-only (RNF-AUD-01/CA-01)", async () => {
    const event = await auditService.record({
      action: AuditAction.ROLE_ASSIGNED,
      entityType: "USER",
      entityId: "usr-target-789",
      actorId: "usr-admin-001",
      actorRole: UserRole.ADMIN,
      outcome: AuditOutcome.SUCCESS,
      requestId: "trace-req-456",
      metadata: {
        assignedRole: UserRole.PSYCHOLOGIST,
        reason: "Designación de orientador universitario",
      },
    });

    expect(event.id).toBe("audit-uuid-1234");
    expect(mockPrisma.auditEvent.create).toHaveBeenCalledTimes(1);
    const callArgs = mockPrisma.auditEvent.create.mock.calls[0][0].data;
    expect(callArgs.action).toBe(AuditAction.ROLE_ASSIGNED);
    expect(callArgs.entityType).toBe("USER");
    expect(callArgs.actorRole).toBe(UserRole.ADMIN);
    expect(callArgs.metadata.requestId).toBe("trace-req-456");
    expect(callArgs.metadata.assignedRole).toBe(UserRole.PSYCHOLOGIST);
  });

  it("debe sanitizar automáticamente los metadatos excluyendo secretos y respuestas clínicas íntimas (RNF-OBS-01)", async () => {
    await auditService.record({
      action: AuditAction.AUTH_LOGIN_FAILED,
      entityType: "AUTH",
      actorId: "student@unsch.edu.pe",
      outcome: AuditOutcome.DENIED,
      metadata: {
        attemptedPassword: "CanarySecretPassword123!",
        sessionToken: "secret_session_token_xyz",
        answers: [3, 2, 3], // PII clínica
        clinicalNotes: "Notas privadas del estudiante",
        clientBrowser: "Desktop Edge",
      },
    });

    const callArgs = mockPrisma.auditEvent.create.mock.calls[0][0].data;
    expect(callArgs.metadata.attemptedPassword).toBe("[REDACTED]");
    expect(callArgs.metadata.sessionToken).toBe("[REDACTED]");
    expect(callArgs.metadata.answers).toBe("[REDACTED]");
    expect(callArgs.metadata.clinicalNotes).toBe("[REDACTED]");
    expect(callArgs.metadata.clientBrowser).toBe("Desktop Edge");
  });

  it("debe rechazar terminantemente cualquier intento de edición o actualización de auditoría (RNF-AUD-02/CA-01)", async () => {
    expect(() => auditService.update("audit-uuid-1234", {})).toThrow(
      AuditImmutabilityError,
    );
    expect(() => auditService.update("audit-uuid-1234", {})).toThrow(
      /inmutables/i,
    );
  });

  it("debe rechazar terminantemente cualquier intento de borrado de registros de auditoría (RNF-AUD-02/CA-01)", async () => {
    expect(() => auditService.delete("audit-uuid-1234")).toThrow(
      AuditImmutabilityError,
    );
    expect(() => auditService.delete("audit-uuid-1234")).toThrow(
      /no pueden eliminarse/i,
    );
  });

  it("debe permitir consultas de solo lectura paginadas para revisiones autorizadas", async () => {
    mockPrisma.auditEvent.findMany.mockResolvedValueOnce([
      { id: "ev-1", action: AuditAction.AUTH_LOGIN },
    ]);

    const results = await auditService.findRecentEvents({ limit: 10 });
    expect(results).toHaveLength(1);
    expect(mockPrisma.auditEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 10, orderBy: { createdAt: "desc" } }),
    );
  });
});
