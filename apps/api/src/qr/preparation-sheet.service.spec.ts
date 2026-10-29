import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { PreparationSheetService } from "./preparation-sheet.service.js";
import { PreparationSheetSource } from "@campusmente/contracts";

describe("PreparationSheetService (CM-FIC-001 / RF-QR-01, HU-QR-01, HU-QR-02, RNF-SEC-04)", () => {
  let service: PreparationSheetService;
  let prismaMock: any;

  const studentAId = "student-a-uuid-1111";
  const studentBId = "student-b-uuid-2222";

  const mockSheetRecord = (
    id: string,
    userId: string,
    revision: number = 1,
    opts: Partial<{
      concerns: string;
      questions: string;
      goals: string;
      selectedTopicIds: string[];
      source: string;
    }> = {},
  ) => ({
    id,
    userId,
    concerns: opts.concerns ?? "Preocupación inicial de prueba",
    questions: opts.questions ?? "Pregunta para consulta",
    goals: opts.goals ?? "Objetivo terapéutico",
    selectedTopicIds: opts.selectedTopicIds ?? ["topic-ansiedad"],
    source: opts.source ?? PreparationSheetSource.MANUAL,
    revision,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  beforeEach(() => {
    prismaMock = {
      preparationSheet: {
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new PreparationSheetService(prismaMock);
  });

  // ---------------------------------------------------------------------------
  // CREATE
  // ---------------------------------------------------------------------------

  describe("create() — Creación de ficha privada de preparación (RF-QR-01/CA-01, HU-QR-01/CA-01)", () => {
    it("crea exitosamente una ficha privada para el estudiante con revisión 1 y textos sanitizados", async () => {
      const mockCreated = mockSheetRecord("sheet-1", studentAId, 1, {
        concerns: "Ansiedad ante exámenes",
      });
      prismaMock.preparationSheet.create.mockResolvedValue(mockCreated);

      const result = await service.create(studentAId, {
        concerns: "Ansiedad ante exámenes",
        questions: "¿Cómo calmarme?",
        goals: "Aprobar con tranquilidad",
        selectedTopicIds: ["topic-1"],
        source: PreparationSheetSource.MANUAL,
      });

      expect(result.id).toBe("sheet-1");
      expect(result.userId).toBe(studentAId);
      expect(result.revision).toBe(1);
      expect(prismaMock.preparationSheet.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: studentAId,
            revision: 1,
          }),
        }),
      );
    });

    it("rechaza la creación si un campo textual excede los 2000 caracteres permitidos", async () => {
      await expect(
        service.create(studentAId, {
          concerns: "A".repeat(2005),
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("rechaza la creación si se seleccionan más de 10 tópicos psicoeducativos", async () => {
      await expect(
        service.create(studentAId, {
          selectedTopicIds: Array.from({ length: 11 }, (_, i) => `topic-${i}`),
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ---------------------------------------------------------------------------
  // READ (List & Detail)
  // ---------------------------------------------------------------------------

  describe("listMySheets() — Consulta de fichas propias", () => {
    it("retorna exclusivamente las fichas del estudiante autenticado", async () => {
      const mySheets = [
        mockSheetRecord("sheet-1", studentAId),
        mockSheetRecord("sheet-2", studentAId),
      ];
      prismaMock.preparationSheet.findMany.mockResolvedValue(mySheets);

      const result = await service.listMySheets(studentAId);

      expect(result).toHaveLength(2);
      expect(prismaMock.preparationSheet.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: studentAId },
        }),
      );
    });
  });

  describe("getById() — Detalle con salvaguarda Anti-IDOR (RNF-SEC-04, S1)", () => {
    it("permite el acceso legítimo del dueño StudentA a su propia ficha", async () => {
      const sheet = mockSheetRecord("sheet-1", studentAId);
      prismaMock.preparationSheet.findUnique.mockResolvedValue(sheet);

      const result = await service.getById(studentAId, "sheet-1");

      expect(result.id).toBe("sheet-1");
      expect(result.userId).toBe(studentAId);
    });

    it("aplica salvaguarda Anti-IDOR: rechaza con 403 Forbidden cuando StudentB intenta ver la ficha de StudentA (S1)", async () => {
      const sheet = mockSheetRecord("sheet-1", studentAId); // pertenece a StudentA
      prismaMock.preparationSheet.findUnique.mockResolvedValue(sheet);

      await expect(
        service.getById(studentBId, "sheet-1"), // intenta acceder StudentB
      ).rejects.toThrow(ForbiddenException);
    });

    it("arroja 404 NotFoundException si la ficha no existe", async () => {
      prismaMock.preparationSheet.findUnique.mockResolvedValue(null);

      await expect(
        service.getById(studentAId, "sheet-non-existent"),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ---------------------------------------------------------------------------
  // UPDATE (PATCH with Concurrency Control)
  // ---------------------------------------------------------------------------

  describe("update() — Modificación con concurrencia optimista y Anti-IDOR (RF-QR-01/CA-02, S1)", () => {
    it("actualiza contenido incrementando revisión de 1 a 2 cuando revision esperada coincide", async () => {
      const existing = mockSheetRecord("sheet-1", studentAId, 1);
      prismaMock.preparationSheet.findUnique.mockResolvedValue(existing);

      const updated = {
        ...existing,
        concerns: "Preocupación modificada",
        revision: 2,
      };
      prismaMock.preparationSheet.update.mockResolvedValue(updated);

      const result = await service.update(studentAId, "sheet-1", {
        expectedRevision: 1,
        concerns: "Preocupación modificada",
      });

      expect(result.concerns).toBe("Preocupación modificada");
      expect(result.revision).toBe(2);
      expect(prismaMock.preparationSheet.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "sheet-1" },
          data: expect.objectContaining({
            concerns: "Preocupación modificada",
            revision: 2,
          }),
        }),
      );
    });

    it("arroja 409 ConflictException ante desajuste de revisión esperada (control de concurrencia optimista S1)", async () => {
      const existing = mockSheetRecord("sheet-1", studentAId, 3);
      prismaMock.preparationSheet.findUnique.mockResolvedValue(existing);

      await expect(
        service.update(studentAId, "sheet-1", {
          expectedRevision: 2, // cliente envía 2, servidor está en 3
          concerns: "Cambio tardío",
        }),
      ).rejects.toThrow(ConflictException);
    });

    it("aplica salvaguarda Anti-IDOR: rechaza con 403 Forbidden cuando StudentB intenta editar la ficha de StudentA (S1)", async () => {
      const existing = mockSheetRecord("sheet-1", studentAId, 1);
      prismaMock.preparationSheet.findUnique.mockResolvedValue(existing);

      await expect(
        service.update(studentBId, "sheet-1", {
          expectedRevision: 1,
          concerns: "Ataque IDOR",
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ---------------------------------------------------------------------------
  // DELETE
  // ---------------------------------------------------------------------------

  describe("delete() — Eliminación con Anti-IDOR (RF-QR-01/CA-02, S1)", () => {
    it("permite al dueño StudentA eliminar su ficha de preparación", async () => {
      const existing = mockSheetRecord("sheet-1", studentAId);
      prismaMock.preparationSheet.findUnique.mockResolvedValue(existing);
      prismaMock.preparationSheet.delete.mockResolvedValue(existing);

      const result = await service.delete(studentAId, "sheet-1");

      expect(result.deleted).toBe(true);
      expect(result.id).toBe("sheet-1");
      expect(prismaMock.preparationSheet.delete).toHaveBeenCalledWith({
        where: { id: "sheet-1" },
      });
    });

    it("aplica salvaguarda Anti-IDOR: rechaza con 403 Forbidden cuando StudentB intenta borrar la ficha de StudentA (S1)", async () => {
      const existing = mockSheetRecord("sheet-1", studentAId);
      prismaMock.preparationSheet.findUnique.mockResolvedValue(existing);

      await expect(
        service.delete(studentBId, "sheet-1"),
      ).rejects.toThrow(ForbiddenException);
    });

    it("arroja 404 NotFoundException si la ficha no existe", async () => {
      prismaMock.preparationSheet.findUnique.mockResolvedValue(null);

      await expect(
        service.delete(studentAId, "sheet-not-found"),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
