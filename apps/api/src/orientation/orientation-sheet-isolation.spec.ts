import { describe, it, expect, vi, beforeEach } from "vitest";
import { OrientationService } from "./orientation.service.js";
import { PreparationSheetService } from "../qr/preparation-sheet.service.js";
import {
  UserRole,
  PreparationSheetSource,
  assertPreparationSheetNotVisibleToProfessionalWithoutPass,
  assertPreparationSheetNeverSentToProvider,
  CompletedPreparationSheetProviderLeakError,
  ProhibitedPayloadError,
  type AllowedGeminiPayload,
} from "@campusmente/contracts";

describe("CM-LLM-009 — Aislamiento de Fichas y Edición sin Fuga de Datos (Spec S13)", () => {
  const studentAId = "student-a-uuid-111";
  const studentBId = "student-b-uuid-222";

  let prismaMock: any;
  let sheetService: PreparationSheetService;
  let orientationService: OrientationService;
  let mockAssistantPort: {
    getModel: ReturnType<typeof vi.fn>;
    generateOrientation: ReturnType<typeof vi.fn>;
  };
  let mockAuditService: {
    recordTelemetry: ReturnType<typeof vi.fn>;
    getAggregatedMetrics: ReturnType<typeof vi.fn>;
  };
  let mockRagService: {
    retrieveContext: ReturnType<typeof vi.fn>;
  };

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

    sheetService = new PreparationSheetService(prismaMock);

    mockAssistantPort = {
      getModel: vi.fn().mockReturnValue("synthetic-gemini-mock"),
      generateOrientation: vi.fn().mockResolvedValue({
        outcome: "SUCCESS" as const,
        text: "Pautas generales para preparar tu visita presencial: define tus motivos y dudas principales.",
        sources: [],
        actions: [{ code: "PREPARE_VISIT_CHECKLIST" }],
        mode: "STANDARD" as const,
      }),
    };

    mockAuditService = {
      recordTelemetry: vi.fn().mockResolvedValue(undefined),
      getAggregatedMetrics: vi.fn().mockResolvedValue({}),
    };

    mockRagService = {
      retrieveContext: vi.fn().mockResolvedValue({
        chunks: [],
        totalRetrieved: 0,
        hasSufficientContext: true,
      }),
    };

    orientationService = new OrientationService(
      mockAssistantPort as any,
      mockAuditService as any,
      mockRagService as any,
    );
  });

  describe("1. Cancelar no escribe en la base de datos (Spec S13 / HU-QR-02/CA-02)", () => {
    it("garantiza que la acción DISCARD tiene cero escrituras (0 create, 0 update)", async () => {
      const result = await sheetService.importDraft(studentAId, {
        action: "DISCARD",
        concerns: "Texto preliminar sugerido por orientación",
        questions: "¿Cómo abordar la confidencialidad?",
        hasManualEdits: false,
      });

      expect(result.discarded).toBe(true);
      expect(result.persisted).toBe(false);
      expect(result.message).toContain(
        "No se persistieron datos en la base de datos",
      );
      expect(prismaMock.preparationSheet.create).toHaveBeenCalledTimes(0);
      expect(prismaMock.preparationSheet.update).toHaveBeenCalledTimes(0);
    });
  });

  describe("2. Editar conserva el origen correcto (Spec S13 / RF-LLM-05/CA-01)", () => {
    it("asigna source LLM_DRAFT si el borrador se guarda sin ediciones manuales", async () => {
      prismaMock.preparationSheet.create.mockResolvedValue({
        id: "sheet-draft-1",
        userId: studentAId,
        concerns: "Pautas de orientación",
        questions: null,
        goals: null,
        selectedTopicIds: [],
        source: PreparationSheetSource.LLM_DRAFT,
        revision: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await sheetService.importDraft(studentAId, {
        action: "APPLY",
        hasManualEdits: false,
        concerns: "Pautas de orientación",
      });

      expect(result.persisted).toBe(true);
      expect(result.sheet?.source).toBe(PreparationSheetSource.LLM_DRAFT);
      expect(prismaMock.preparationSheet.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            source: PreparationSheetSource.LLM_DRAFT,
          }),
        }),
      );
    });

    it("asigna source MIXED si el estudiante edita el borrador antes de guardar", async () => {
      prismaMock.preparationSheet.create.mockResolvedValue({
        id: "sheet-mixed-1",
        userId: studentAId,
        concerns: "Pautas de orientación + Mis notas personales",
        questions: "¿Puedo cambiar de psicólogo?",
        goals: "Mejorar hábitos de estudio",
        selectedTopicIds: ["topic-1"],
        source: PreparationSheetSource.MIXED,
        revision: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await sheetService.importDraft(studentAId, {
        action: "APPLY",
        hasManualEdits: true,
        concerns: "Pautas de orientación + Mis notas personales",
        questions: "¿Puedo cambiar de psicólogo?",
        goals: "Mejorar hábitos de estudio",
        selectedTopicIds: ["topic-1"],
      });

      expect(result.persisted).toBe(true);
      expect(result.sheet?.source).toBe(PreparationSheetSource.MIXED);
      expect(prismaMock.preparationSheet.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            source: PreparationSheetSource.MIXED,
          }),
        }),
      );
    });

    it("actualizar una ficha existente incrementa revisión y eleva source a MIXED", async () => {
      prismaMock.preparationSheet.findUnique.mockResolvedValue({
        id: "sheet-existing",
        userId: studentAId,
        concerns: "Texto original",
        questions: null,
        goals: null,
        selectedTopicIds: [],
        source: PreparationSheetSource.LLM_DRAFT,
        revision: 2,
      });

      prismaMock.preparationSheet.update.mockResolvedValue({
        id: "sheet-existing",
        userId: studentAId,
        concerns: "Texto actualizado",
        questions: null,
        goals: null,
        selectedTopicIds: [],
        source: PreparationSheetSource.MIXED,
        revision: 3,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await sheetService.importDraft(studentAId, {
        action: "APPLY",
        sheetId: "sheet-existing",
        expectedRevision: 2,
        hasManualEdits: true,
        concerns: "Texto actualizado",
      });

      expect(result.persisted).toBe(true);
      expect(result.sheet?.revision).toBe(3);
      expect(result.sheet?.source).toBe(PreparationSheetSource.MIXED);
    });
  });

  describe("3. El proveedor LLM nunca ve la ficha completada (Spec S13 / RF-LLM-05 / RNF-PRI-10)", () => {
    it("verifica que el flujo de orientación PREPARE_VISIT envía cero datos de ficha privada al adapter", async () => {
      const response = await orientationService.handleTaskRequest(
        "PREPARE_VISIT",
        {
          userQuery: "¿Qué debo reflexionar antes de mi primera consulta?",
          llmAccepted: true,
        },
        studentAId,
      );

      expect(response.outcome).toBe("SUCCESS");
      expect(mockAssistantPort.generateOrientation).toHaveBeenCalledTimes(1);

      const capturedPayload = mockAssistantPort.generateOrientation.mock
        .calls[0][0] as AllowedGeminiPayload;

      // El payload contiene únicamente los campos estrictamente autorizados
      expect(capturedPayload.taskCode).toBe("PREPARE_VISIT");
      expect(capturedPayload.userQuery).toBe(
        "¿Qué debo reflexionar antes de mi primera consulta?",
      );
      expect((capturedPayload as any).sheetId).toBeUndefined();
      expect((capturedPayload as any).preparationSheet).toBeUndefined();
      expect((capturedPayload as any).concerns).toBeUndefined();
      expect((capturedPayload as any).questions).toBeUndefined();
      expect((capturedPayload as any).goals).toBeUndefined();
    });

    it("rechaza de inmediato si se intenta transmitir un objeto con sheetId o volcado de ficha al adapter", () => {
      const leakyPayload = {
        taskCode: "PREPARE_VISIT",
        userQuery: "Orientación",
        sheetId: "sheet-uuid-private-123",
      };

      expect(() =>
        assertPreparationSheetNeverSentToProvider(leakyPayload),
      ).toThrow(CompletedPreparationSheetProviderLeakError);
    });
  });

  describe("4. La ficha no se comparte automáticamente ni es visible sin pase QR (RF-LLM-05/CA-02, RF-QR-01/CA-03)", () => {
    it("prohíbe el acceso a psicólogos o administradores si no existe pase QR activo", () => {
      expect(() =>
        assertPreparationSheetNotVisibleToProfessionalWithoutPass(
          UserRole.PSYCHOLOGIST,
          false,
        ),
      ).toThrow(/CLINICAL_PRIVACY_VIOLATION/);

      expect(() =>
        assertPreparationSheetNotVisibleToProfessionalWithoutPass(
          UserRole.ADMIN,
          false,
        ),
      ).toThrow(/CLINICAL_PRIVACY_VIOLATION/);

      // Con pase QR activo autorizado por el estudiante, la verificación pasa
      expect(
        assertPreparationSheetNotVisibleToProfessionalWithoutPass(
          UserRole.PSYCHOLOGIST,
          true,
        ),
      ).toBe(true);
    });
  });
});
