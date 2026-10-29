import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { ChecklistService } from "./checklist.service.js";
import {
  ChecklistItemCategory,
  CANONICAL_CHECKLIST_SUGGESTIONS,
} from "@campusmente/contracts";

describe("ChecklistService (CM-CHK-001 / S4, RF-SIM-06, HU-SIM-04, RNF-SEC-04)", () => {
  let service: ChecklistService;
  let prismaMock: any;

  const studentAId = "student-a-uuid-1111";
  const studentBId = "student-b-uuid-2222";

  const mockChecklistRecord = (
    id: string,
    userId: string,
    revision: number = 1,
    opts: Partial<{
      title: string;
      bringQrPass: boolean;
      items: any[];
    }> = {},
  ) => ({
    id,
    userId,
    title: opts.title ?? "Mi lista de preparación",
    reasonsToCommunicate: "Motivo de prueba",
    questionsToAsk: "Pregunta de prueba",
    locationNotes: "Pabellón bienestar",
    validatedScheduleNotes: "Lunes a viernes 8am-1pm",
    requiredDocuments: "DNI o carnet",
    bringQrPass: opts.bringQrPass ?? false,
    sharedWithProfessional: false,
    revision,
    createdAt: new Date(),
    updatedAt: new Date(),
    items: opts.items ?? [
      {
        id: "item-1",
        checklistId: id,
        text: "Carnet universitario",
        isCompleted: true,
        displayOrder: 1,
        category: ChecklistItemCategory.DOCUMENT,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
  });

  beforeEach(() => {
    prismaMock = {
      simulatorChecklist: {
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      simulatorChecklistItem: {
        deleteMany: vi.fn(),
        createMany: vi.fn(),
      },
      $transaction: vi.fn((callback) => callback(prismaMock)),
    };
    service = new ChecklistService(prismaMock);
  });

  // ---------------------------------------------------------------------------
  // CREATE
  // ---------------------------------------------------------------------------

  describe("createChecklist() — Creación privada sin LLM (RF-SIM-06/CA-01..03, HU-SIM-04/CA-01)", () => {
    it("crea una checklist privada con sharedWithProfessional=false y revisión 1", async () => {
      const mockCreated = mockChecklistRecord("chk-new-1", studentAId, 1);
      prismaMock.simulatorChecklist.create.mockResolvedValue(mockCreated);

      const result = await service.createChecklist(studentAId, {
        title: "Mi lista de preparación",
        bringQrPass: false,
        items: [
          {
            text: "Carnet universitario",
            isCompleted: true,
            displayOrder: 1,
            category: ChecklistItemCategory.DOCUMENT,
          },
        ],
      });

      expect(result.id).toBe("chk-new-1");
      expect(result.userId).toBe(studentAId);
      expect(result.sharedWithProfessional).toBe(false);
      expect(result.revision).toBe(1);
      expect(result.items).toHaveLength(1);
      expect(prismaMock.simulatorChecklist.create).toHaveBeenCalled();
    });

    it("precarga sugerencias canónicas institucionales cuando no se suministran ítems iniciales", async () => {
      const mockCreatedWithDefaults = mockChecklistRecord(
        "chk-defaults-1",
        studentAId,
        1,
        {
          items: CANONICAL_CHECKLIST_SUGGESTIONS.map((sug, idx) => ({
            id: `item-def-${idx}`,
            checklistId: "chk-defaults-1",
            text: sug.text,
            isCompleted: false,
            displayOrder: sug.displayOrder,
            category: sug.category,
            createdAt: new Date(),
            updatedAt: new Date(),
          })),
        },
      );
      prismaMock.simulatorChecklist.create.mockResolvedValue(
        mockCreatedWithDefaults,
      );

      const result = await service.createChecklist(studentAId, {
        title: "Preparación guiada",
      });

      expect(result.items.length).toBeGreaterThanOrEqual(4);
      expect(prismaMock.simulatorChecklist.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            items: expect.objectContaining({
              create: expect.arrayContaining([
                expect.objectContaining({
                  category: ChecklistItemCategory.DOCUMENT,
                }),
              ]),
            }),
          }),
        }),
      );
    });

    it("rechaza la creación si se superan los límites de longitud de caracteres", async () => {
      await expect(
        service.createChecklist(studentAId, {
          title: "A".repeat(205),
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ---------------------------------------------------------------------------
  // READ (List & Detail)
  // ---------------------------------------------------------------------------

  describe("listMyChecklists() — Listado privado del estudiante", () => {
    it("retorna exclusivamente las checklists pertenecientes al estudiante autenticado", async () => {
      const myLists = [
        mockChecklistRecord("chk-1", studentAId),
        mockChecklistRecord("chk-2", studentAId),
      ];
      prismaMock.simulatorChecklist.findMany.mockResolvedValue(myLists);

      const result = await service.listMyChecklists(studentAId);

      expect(result).toHaveLength(2);
      expect(prismaMock.simulatorChecklist.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: studentAId },
        }),
      );
    });
  });

  describe("getChecklistById() — Detalle con salvaguarda Anti-IDOR (S4, RNF-SEC-04)", () => {
    it("permite el acceso legítimo del dueño StudentA a su propia checklist", async () => {
      const checklist = mockChecklistRecord("chk-1", studentAId);
      prismaMock.simulatorChecklist.findUnique.mockResolvedValue(checklist);

      const result = await service.getChecklistById(studentAId, "chk-1");

      expect(result.id).toBe("chk-1");
      expect(result.userId).toBe(studentAId);
    });

    it("aplica salvaguarda Anti-IDOR: rechaza con 403 Forbidden cuando StudentB intenta ver la checklist de StudentA (S4)", async () => {
      const checklist = mockChecklistRecord("chk-1", studentAId); // pertenece a StudentA
      prismaMock.simulatorChecklist.findUnique.mockResolvedValue(checklist);

      await expect(
        service.getChecklistById(studentBId, "chk-1"), // intenta acceder StudentB
      ).rejects.toThrow(ForbiddenException);
    });

    it("arroja 404 NotFoundException si la checklist no existe", async () => {
      prismaMock.simulatorChecklist.findUnique.mockResolvedValue(null);

      await expect(
        service.getChecklistById(studentAId, "chk-non-existent"),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ---------------------------------------------------------------------------
  // UPDATE (PATCH with Concurrency Control)
  // ---------------------------------------------------------------------------

  describe("updateChecklist() — Actualización con concurrencia y Anti-IDOR (S4, RF-SIM-06/CA-02)", () => {
    it("actualiza contenido e ítems incrementando revisión de 1 a 2 cuando revision esperada coincide", async () => {
      const existing = mockChecklistRecord("chk-1", studentAId, 1);
      prismaMock.simulatorChecklist.findUnique.mockResolvedValue(existing);

      const updatedRecord = {
        ...existing,
        title: "Título actualizado",
        revision: 2,
        items: [
          {
            id: "item-new-1",
            checklistId: "chk-1",
            text: "DNI original",
            isCompleted: true,
            displayOrder: 1,
            category: ChecklistItemCategory.DOCUMENT,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      };
      prismaMock.simulatorChecklist.update.mockResolvedValue(updatedRecord);

      const result = await service.updateChecklist(studentAId, "chk-1", {
        expectedRevision: 1,
        title: "Título actualizado",
        items: [
          {
            text: "DNI original",
            isCompleted: true,
            displayOrder: 1,
            category: ChecklistItemCategory.DOCUMENT,
          },
        ],
      });

      expect(result.title).toBe("Título actualizado");
      expect(result.revision).toBe(2);
      expect(prismaMock.simulatorChecklistItem.deleteMany).toHaveBeenCalled();
      expect(prismaMock.simulatorChecklistItem.createMany).toHaveBeenCalled();
    });

    it("arroja 409 ConflictException ante desajuste de revisión esperada (control de concurrencia optimista S4)", async () => {
      const existing = mockChecklistRecord("chk-1", studentAId, 3); // servidor tiene rev 3
      prismaMock.simulatorChecklist.findUnique.mockResolvedValue(existing);

      await expect(
        service.updateChecklist(studentAId, "chk-1", {
          expectedRevision: 2, // cliente envía rev 2 desactualizada
          title: "Intento desactualizado",
        }),
      ).rejects.toThrow(ConflictException);
    });

    it("aplica salvaguarda Anti-IDOR: rechaza con 403 Forbidden cuando StudentB intenta editar la checklist de StudentA (S4)", async () => {
      const existing = mockChecklistRecord("chk-1", studentAId, 1);
      prismaMock.simulatorChecklist.findUnique.mockResolvedValue(existing);

      await expect(
        service.updateChecklist(studentBId, "chk-1", {
          expectedRevision: 1,
          title: "Ataque IDOR",
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ---------------------------------------------------------------------------
  // DELETE
  // ---------------------------------------------------------------------------

  describe("deleteChecklist() — Eliminación con Anti-IDOR y sin efectos colaterales en fichas/QR (S4)", () => {
    it("permite al dueño StudentA eliminar su checklist", async () => {
      const existing = mockChecklistRecord("chk-1", studentAId);
      prismaMock.simulatorChecklist.findUnique.mockResolvedValue(existing);
      prismaMock.simulatorChecklist.delete.mockResolvedValue(existing);

      const result = await service.deleteChecklist(studentAId, "chk-1");

      expect(result.deleted).toBe(true);
      expect(result.id).toBe("chk-1");
      expect(prismaMock.simulatorChecklist.delete).toHaveBeenCalledWith({
        where: { id: "chk-1" },
      });
    });

    it("aplica salvaguarda Anti-IDOR: rechaza con 403 Forbidden cuando StudentB intenta borrar la checklist de StudentA (S4)", async () => {
      const existing = mockChecklistRecord("chk-1", studentAId);
      prismaMock.simulatorChecklist.findUnique.mockResolvedValue(existing);

      await expect(
        service.deleteChecklist(studentBId, "chk-1"),
      ).rejects.toThrow(ForbiddenException);
    });

    it("arroja 404 NotFoundException si la checklist no existe", async () => {
      prismaMock.simulatorChecklist.findUnique.mockResolvedValue(null);

      await expect(
        service.deleteChecklist(studentAId, "chk-not-found"),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
