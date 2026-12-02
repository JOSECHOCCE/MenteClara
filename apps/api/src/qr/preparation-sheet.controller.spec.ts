import { describe, it, expect, vi, beforeEach } from "vitest";
import { PreparationSheetController } from "./preparation-sheet.controller.js";
import { PreparationSheetService } from "./preparation-sheet.service.js";
import {
  UserRole,
  PreparationSheetSource,
  type AuthenticatedUser,
} from "@campusmente/contracts";

describe("PreparationSheetController (CM-LLM-009 / Spec S13)", () => {
  let controller: PreparationSheetController;
  let serviceMock: any;

  const mockStudent: AuthenticatedUser = {
    id: "student-uuid-1",
    email: "student@universidad.edu.pe",
    role: UserRole.STUDENT,
  };

  beforeEach(() => {
    serviceMock = {
      create: vi.fn(),
      listMySheets: vi.fn(),
      getById: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      getDraftPreview: vi.fn(),
      importDraft: vi.fn(),
    };
    controller = new PreparationSheetController(
      serviceMock as unknown as PreparationSheetService,
    );
  });

  describe("GET /preparation-sheets/draft/preview", () => {
    it("retorna plantilla editable no persistida sin modificar estado", async () => {
      serviceMock.getDraftPreview.mockReturnValue({
        concerns: "Inquietud académica",
        questions: "¿Cómo calmar el estrés?",
        goals: "Aprobar exámenes",
        selectedTopicIds: [],
        source: PreparationSheetSource.LLM_DRAFT,
        isDraft: true,
        persisted: false,
      });

      const result = await controller.getDraftPreview();

      expect(result.isDraft).toBe(true);
      expect(result.persisted).toBe(false);
      expect(result.source).toBe(PreparationSheetSource.LLM_DRAFT);
      expect(serviceMock.getDraftPreview).toHaveBeenCalledTimes(1);
    });
  });

  describe("POST /preparation-sheets/draft/action (Spec S13: 'Cancelar no escribe')", () => {
    it("descartar (DISCARD) no persiste en base de datos y retorna confirmación", async () => {
      serviceMock.importDraft.mockResolvedValue({
        action: "DISCARD",
        persisted: false,
        discarded: true,
        message:
          "Borrador descartado. No se persistieron datos en la base de datos.",
      });

      const result = await controller.handleDraftAction(mockStudent, {
        action: "DISCARD",
        concerns: "Texto no aceptado",
        hasManualEdits: false,
      });

      expect(result.action).toBe("DISCARD");
      expect(result.persisted).toBe(false);
      expect(result.discarded).toBe(true);
      expect(serviceMock.importDraft).toHaveBeenCalledWith(mockStudent.id, {
        action: "DISCARD",
        concerns: "Texto no aceptado",
        hasManualEdits: false,
      });
    });

    it("aplicar (APPLY) borrador con edición asigna source MIXED", async () => {
      serviceMock.importDraft.mockResolvedValue({
        action: "APPLY",
        persisted: true,
        discarded: false,
        sheet: {
          id: "sheet-uuid-new",
          userId: mockStudent.id,
          source: PreparationSheetSource.MIXED,
          revision: 1,
        },
      });

      const result = await controller.handleDraftAction(mockStudent, {
        action: "APPLY",
        hasManualEdits: true,
        concerns: "Texto personalizado por estudiante",
      });

      expect(result.action).toBe("APPLY");
      expect(result.persisted).toBe(true);
      expect(result.sheet?.source).toBe(PreparationSheetSource.MIXED);
    });
  });
});
