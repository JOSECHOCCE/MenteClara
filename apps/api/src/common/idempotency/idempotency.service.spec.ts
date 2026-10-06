import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  BadRequestException,
  ConflictException,
  GoneException,
  ForbiddenException,
} from "@nestjs/common";
import { IdempotencyService } from "./idempotency.service.js";
import { IdempotencyStatus } from "@campusmente/contracts";

describe("IdempotencyService (CM-SEC-005 / RNF-REL-05, RNF-REL-06, DOC-22)", () => {
  let service: IdempotencyService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      idempotencyRecord: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
    };
    service = new IdempotencyService(mockPrisma);
  });

  describe("acquireLockOrGetRecord", () => {
    it("debe rechazar claves de idempotencia con formato inválido o longitud menor a 16 caracteres", async () => {
      await expect(
        service.acquireLockOrGetRecord({
          actorId: "usr-student-001",
          operation: "CREATE_ASSESSMENT",
          idempotencyKey: "short-key",
          payload: { assessmentId: "123" },
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("debe crear un nuevo registro IN_PROGRESS cuando no existe registro previo para actor+operación+clave", async () => {
      mockPrisma.idempotencyRecord.findUnique.mockResolvedValue(null);
      mockPrisma.idempotencyRecord.create.mockResolvedValue({
        id: "rec-uuid-001",
        actorId: "usr-student-001",
        operation: "CREATE_ASSESSMENT",
        status: IdempotencyStatus.IN_PROGRESS,
      });

      const result = await service.acquireLockOrGetRecord({
        actorId: "usr-student-001",
        operation: "CREATE_ASSESSMENT",
        idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
        payload: { answers: [1, 2, 3] },
      });

      expect(result.isReplay).toBe(false);
      expect(result.recordId).toBe("rec-uuid-001");
      expect(mockPrisma.idempotencyRecord.create).toHaveBeenCalledTimes(1);
      const createData =
        mockPrisma.idempotencyRecord.create.mock.calls[0][0].data;
      expect(createData.actorId).toBe("usr-student-001");
      expect(createData.operation).toBe("CREATE_ASSESSMENT");
      expect(createData.status).toBe(IdempotencyStatus.IN_PROGRESS);
      expect(createData.expiresAt).toBeInstanceOf(Date);
    });

    it("debe devolver isReplay=true y el registro guardado cuando ya fue completado con el mismo payload", async () => {
      const payload = { answers: [1, 2, 3] };
      mockPrisma.idempotencyRecord.findUnique.mockImplementation(
        async (_query: any) => {
          return {
            id: "rec-uuid-002",
            actorId: "usr-student-001",
            operation: "CREATE_ASSESSMENT",
            payloadHash: (service as any).calculatePayloadHash(payload),
            status: IdempotencyStatus.COMPLETED,
            statusCode: 201,
            responseBody: { id: "eval-999", score: 14 },
            expiresAt: new Date(Date.now() + 1000 * 3600), // Válido
          };
        },
      );

      const result = await service.acquireLockOrGetRecord({
        actorId: "usr-student-001",
        operation: "CREATE_ASSESSMENT",
        idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
        payload,
      });

      expect(result.isReplay).toBe(true);
      expect(result.record?.statusCode).toBe(201);
      expect((result.record?.responseBody as any).score).toBe(14);
      expect(mockPrisma.idempotencyRecord.create).not.toHaveBeenCalled();
    });

    it("debe lanzar 409 Conflict si la clave ya fue usada pero el payload es diferente (DOC-22)", async () => {
      mockPrisma.idempotencyRecord.findUnique.mockResolvedValue({
        id: "rec-uuid-003",
        actorId: "usr-student-001",
        operation: "CREATE_ASSESSMENT",
        payloadHash: "different-hash-value-12345",
        status: IdempotencyStatus.COMPLETED,
        expiresAt: new Date(Date.now() + 1000 * 3600),
      });

      await expect(
        service.acquireLockOrGetRecord({
          actorId: "usr-student-001",
          operation: "CREATE_ASSESSMENT",
          idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
          payload: { answers: [3, 3, 3] },
        }),
      ).rejects.toThrow(ConflictException);
    });

    it("debe lanzar 409 Conflict si la operación asociada está aún en curso (IN_PROGRESS)", async () => {
      const payload = { answers: [1, 2, 3] };
      mockPrisma.idempotencyRecord.findUnique.mockImplementation(async () => ({
        id: "rec-uuid-004",
        actorId: "usr-student-001",
        operation: "CREATE_ASSESSMENT",
        payloadHash: (service as any).calculatePayloadHash(payload),
        status: IdempotencyStatus.IN_PROGRESS,
        expiresAt: new Date(Date.now() + 1000 * 3600),
      }));

      await expect(
        service.acquireLockOrGetRecord({
          actorId: "usr-student-001",
          operation: "CREATE_ASSESSMENT",
          idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
          payload,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it("debe permitir reintentar si el registro anterior ha expirado (> 24 h demo)", async () => {
      const payload = { answers: [1, 2, 3] };
      mockPrisma.idempotencyRecord.findUnique.mockResolvedValue({
        id: "rec-uuid-expired",
        actorId: "usr-student-001",
        operation: "CREATE_ASSESSMENT",
        payloadHash: (service as any).calculatePayloadHash(payload),
        status: IdempotencyStatus.COMPLETED,
        expiresAt: new Date(Date.now() - 1000), // Expirado en el pasado
      });
      mockPrisma.idempotencyRecord.update.mockResolvedValue({
        id: "rec-uuid-expired",
        status: IdempotencyStatus.IN_PROGRESS,
      });

      const result = await service.acquireLockOrGetRecord({
        actorId: "usr-student-001",
        operation: "CREATE_ASSESSMENT",
        idempotencyKey: "123e4567-e89b-12d3-a456-426614174000",
        payload,
      });

      expect(result.isReplay).toBe(false);
      expect(result.recordId).toBe("rec-uuid-expired");
      expect(mockPrisma.idempotencyRecord.update).toHaveBeenCalledTimes(1);
    });
  });

  describe("commitSuccess y markFailed", () => {
    it("debe actualizar el registro a COMPLETED con statusCode y responseBody", async () => {
      mockPrisma.idempotencyRecord.update.mockResolvedValue({});

      await service.commitSuccess(
        "rec-123",
        201,
        { id: "res-1" },
        "qr-pass:99",
      );

      expect(mockPrisma.idempotencyRecord.update).toHaveBeenCalledWith({
        where: { id: "rec-123" },
        data: expect.objectContaining({
          status: IdempotencyStatus.COMPLETED,
          statusCode: 201,
          responseBody: { id: "res-1" },
          authorizedResultReference: "qr-pass:99",
        }),
      });
    });

    it("debe marcar el registro como FAILED ante error", async () => {
      mockPrisma.idempotencyRecord.update.mockResolvedValue({});

      await service.markFailed("rec-123");

      expect(mockPrisma.idempotencyRecord.update).toHaveBeenCalledWith({
        where: { id: "rec-123" },
        data: expect.objectContaining({
          status: IdempotencyStatus.FAILED,
        }),
      });
    });
  });

  describe("verifyReplayEligibility (DOC-22)", () => {
    it("debe rechazar replay con 410 Gone si el recurso fue revocado", () => {
      expect(() => {
        service.verifyReplayEligibility({
          record: { status: IdempotencyStatus.COMPLETED },
          actorAuthorized: true,
          resourceRevoked: true,
        });
      }).toThrow(GoneException);
    });

    it("debe rechazar replay con 403 Forbidden si el actor ya no está autorizado", () => {
      expect(() => {
        service.verifyReplayEligibility({
          record: { status: IdempotencyStatus.COMPLETED },
          actorAuthorized: false,
          resourceRevoked: false,
        });
      }).toThrow(ForbiddenException);
    });

    it("debe permitir replay cuando el recurso no está revocado y el actor está autorizado", () => {
      expect(() => {
        service.verifyReplayEligibility({
          record: { status: IdempotencyStatus.COMPLETED },
          actorAuthorized: true,
          resourceRevoked: false,
        });
      }).not.toThrow();
    });
  });
});
