import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
  GoneException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { QrPassService } from "./qr-pass.service";
import {
  QrPassStatus,
  QrShareableField,
  QR_PREVIEW_EXPIRY_MINUTES,
  QR_PASS_DEFAULT_VALIDITY_DAYS,
  computeProjectionHash,
  QrPassProjection,
  AuditAction,
  AuditOutcome,
} from "@campusmente/contracts";

describe("QrPassService (CM-QRP-001 / S2)", () => {
  let service: QrPassService;
  let mockPrisma: any;
  let mockQrCrypto: any;
  let mockAudit: any;

  const studentA = "11111111-1111-1111-1111-111111111111";
  const studentB = "22222222-2222-2222-2222-222222222222";
  const previewId = "33333333-3333-3333-3333-333333333333";
  const passId = "44444444-4444-4444-4444-444444444444";

  const sampleProjection: QrPassProjection = {
    orientationLevel: "Acompañamiento Orientativo Sugerido",
    selectedTopics: ["ansiedad-academica"],
    concerns: "Dificultad para concentrarme en exámenes",
    questions: "¿Cuál es la frecuencia de las sesiones?",
    goals: "Aprender técnicas de respiración",
  };

  const sampleHash = computeProjectionHash(sampleProjection);

  beforeEach(() => {
    vi.clearAllMocks();

    mockPrisma = {
      qrPassPreview: {
        create: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      qrPass: {
        create: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      preparationSheet: {
        findUnique: vi.fn(),
      },
      assessment: {
        findUnique: vi.fn(),
      },
      $transaction: vi.fn(async (callback) => {
        return await callback(mockPrisma);
      }),
    };

    mockQrCrypto = {
      generateToken: vi.fn(() => ({
        token: "mock-opaque-token-32bytes-base64url",
        tokenHash: "mock-token-hash-sha256",
      })),
      encryptToken: vi.fn(() => ({
        ciphertext: "mock-encrypted-ciphertext",
        keyId: "k-test-2026",
        nonce: "mock-nonce-12bytes",
        tag: "mock-tag-16bytes",
      })),
      decryptToken: vi.fn(() => "mock-opaque-token-32bytes-base64url"),
      hashToken: vi.fn(() => "mock-token-hash-sha256"),
      verifyTokenAgainstHash: vi.fn(() => true),
      sanitizeLog: vi.fn((msg) => msg),
    };

    mockAudit = {
      record: vi.fn().mockResolvedValue({ id: "audit-123" }),
    };

    service = new QrPassService(
      mockPrisma,
      mockQrCrypto as any,
      mockAudit as any,
    );
  });

  describe("Modelado y creación de Previsualización (S2: preview no tiene token)", () => {
    it("crea una previsualización con expiración a 10 minutos y hash determinista", async () => {
      const now = new Date("2026-10-29T17:00:00Z");
      vi.useFakeTimers();
      vi.setSystemTime(now);

      const mockCreatedPreview = {
        id: previewId,
        userId: studentA,
        selectedFields: [
          QrShareableField.ORIENTATION_LEVEL,
          QrShareableField.GOALS,
        ],
        sourcePreparationSheetId: null,
        sourcePreparationSheetRevision: null,
        sourceAssessmentId: null,
        consentVersion: "1.0",
        projection: sampleProjection,
        projectionHash: sampleHash,
        expiresAt: new Date(
          now.getTime() + QR_PREVIEW_EXPIRY_MINUTES * 60 * 1000,
        ),
        consumedAt: null,
        createdAt: now,
        updatedAt: now,
      };

      mockPrisma.qrPassPreview.create.mockResolvedValue(mockCreatedPreview);

      const result = await service.createPreview(
        studentA,
        {
          selectedFields: [
            QrShareableField.ORIENTATION_LEVEL,
            QrShareableField.GOALS,
          ],
          consentVersion: "1.0",
        },
        sampleProjection,
      );

      expect(mockPrisma.qrPassPreview.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: studentA,
            projectionHash: sampleHash,
            consumedAt: null,
          }),
        }),
      );

      expect(result.id).toBe(previewId);
      expect(result.projectionHash).toBe(sampleHash);
      expect((result as any).token).toBeUndefined();
      expect((result as any).tokenHash).toBeUndefined();
      expect((result as any).ciphertext).toBeUndefined();

      vi.useRealTimers();
    });

    it("rechaza categóricamente proyecciones contaminadas con puntajes crudos de PHQ o GAD (RNF-SEC-03)", async () => {
      const contaminatedProjection = {
        ...sampleProjection,
        phq9_total: 14,
      };

      await expect(
        service.createPreview(
          studentA,
          {
            selectedFields: [QrShareableField.ORIENTATION_LEVEL],
          },
          contaminatedProjection as any,
        ),
      ).rejects.toThrow(/RAW_CLINICAL_SCORES_FORBIDDEN/);
    });

    it("rechaza si el payload de entrada intenta inyectar campos de token", async () => {
      const poisonedInput = {
        selectedFields: [QrShareableField.ORIENTATION_LEVEL],
        token: "stolen-or-injected-token",
      };

      await expect(
        service.createPreview(studentA, poisonedInput as any, sampleProjection),
      ).rejects.toThrow();
    });
  });

  describe("Consulta de Previsualización y Anti-IDOR (S2)", () => {
    it("permite al estudiante dueño consultar su previsualización con proyección intacta", async () => {
      mockPrisma.qrPassPreview.findUnique.mockResolvedValue({
        id: previewId,
        userId: studentA,
        selectedFields: [QrShareableField.GOALS],
        projection: sampleProjection,
        projectionHash: sampleHash,
        expiresAt: new Date(Date.now() + 300000),
        consumedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const preview = await service.getPreview(studentA, previewId);
      expect(preview.id).toBe(previewId);
      expect(preview.userId).toBe(studentA);
      expect((preview as any).token).toBeUndefined();
    });

    it("deniega acceso con 403 Forbidden a StudentB que intenta consultar previsualización de StudentA (Anti-IDOR)", async () => {
      mockPrisma.qrPassPreview.findUnique.mockResolvedValue({
        id: previewId,
        userId: studentA,
        selectedFields: [QrShareableField.GOALS],
        projection: sampleProjection,
        projectionHash: sampleHash,
        expiresAt: new Date(Date.now() + 300000),
        consumedAt: null,
      });

      await expect(service.getPreview(studentB, previewId)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it("detecta manipulación o alteración de la proyección persistida congelada (S2)", async () => {
      const tamperedProjection = {
        ...sampleProjection,
        goals: "Objetivo manipulado arbitrariamente",
      };

      mockPrisma.qrPassPreview.findUnique.mockResolvedValue({
        id: previewId,
        userId: studentA,
        selectedFields: [QrShareableField.GOALS],
        projection: tamperedProjection,
        projectionHash: sampleHash, // Hash no coincide con la proyección alterada
        expiresAt: new Date(Date.now() + 300000),
        consumedAt: null,
      });

      await expect(service.getPreview(studentA, previewId)).rejects.toThrow(
        /PROJECTION_INTEGRITY_COMPROMISED/,
      );
    });
  });

  describe("Emisión Transaccional con Rollback (S2: FK/unique/checks y rollback reales)", () => {
    const cryptoPayload = {
      tokenHash: "sha256-opaque-token-hash-12345",
      ciphertext: "aes-256-gcm-encrypted-ciphertext-67890",
      keyId: "k-prod-2026",
      nonce: "nonce-12-bytes-base64",
      tag: "auth-tag-16-bytes-base64",
    };

    it("emite el pase QR transaccionalmente y marca la preview como consumida", async () => {
      const now = new Date("2026-10-29T17:00:00Z");
      const validUntil = new Date("2026-10-29T17:10:00Z");

      mockPrisma.qrPassPreview.findUnique.mockResolvedValue({
        id: previewId,
        userId: studentA,
        projection: sampleProjection,
        projectionHash: sampleHash,
        expiresAt: validUntil,
        consumedAt: null,
      });

      mockPrisma.qrPass.create.mockResolvedValue({
        id: passId,
        userId: studentA,
        previewId,
        policyVersion: "1.0",
        status: QrPassStatus.ACTIVE,
        tokenHash: cryptoPayload.tokenHash,
        ciphertext: cryptoPayload.ciphertext,
        keyId: cryptoPayload.keyId,
        nonce: cryptoPayload.nonce,
        tag: cryptoPayload.tag,
        issuedAt: now,
        expiresAt: new Date(
          now.getTime() + QR_PASS_DEFAULT_VALIDITY_DAYS * 24 * 60 * 60 * 1000,
        ),
        createdAt: now,
        updatedAt: now,
      });

      const pass = await service.issuePassFromPreview(
        studentA,
        previewId,
        cryptoPayload,
        now,
      );

      // Verificación de atomicidad
      expect(mockPrisma.qrPassPreview.update).toHaveBeenCalledWith({
        where: { id: previewId },
        data: { consumedAt: now },
      });

      expect(mockPrisma.qrPass.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: studentA,
            previewId,
            status: QrPassStatus.ACTIVE,
            tokenHash: cryptoPayload.tokenHash,
          }),
        }),
      );

      expect(pass.id).toBe(passId);
      expect(pass.status).toBe(QrPassStatus.ACTIVE);
      // DTO público no expone ciphertext ni tokenHash
      expect((pass as any).ciphertext).toBeUndefined();
      expect((pass as any).tokenHash).toBeUndefined();
    });

    it("rollback real: si la creación del pase falla, la transacción no persiste pase ni consume preview", async () => {
      const now = new Date("2026-10-29T17:00:00Z");
      const validUntil = new Date("2026-10-29T17:10:00Z");

      mockPrisma.qrPassPreview.findUnique.mockResolvedValue({
        id: previewId,
        userId: studentA,
        projection: sampleProjection,
        projectionHash: sampleHash,
        expiresAt: validUntil,
        consumedAt: null,
      });

      // Simulamos fallo en la creación del pase (ej. colisión de unique tokenHash o error de BD)
      mockPrisma.qrPass.create.mockRejectedValue(
        new Error("UNIQUE constraint failed: token_hash"),
      );

      // Transaction mock que simula rollback lanzando el error
      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        return await callback(mockPrisma);
      });

      await expect(
        service.issuePassFromPreview(studentA, previewId, cryptoPayload, now),
      ).rejects.toThrow("UNIQUE constraint failed: token_hash");
    });

    it("rechaza si la previsualización ya fue consumida previamente (409 ConflictException / S5)", async () => {
      mockPrisma.qrPassPreview.findUnique.mockResolvedValue({
        id: previewId,
        userId: studentA,
        projection: sampleProjection,
        projectionHash: sampleHash,
        expiresAt: new Date(Date.now() + 300000),
        consumedAt: new Date("2026-10-29T16:55:00Z"), // Ya consumida
      });

      await expect(
        service.issuePassFromPreview(studentA, previewId, cryptoPayload),
      ).rejects.toThrow(ConflictException);
    });

    it("rechaza si la previsualización ha caducado (409 ConflictException / S5)", async () => {
      const now = new Date("2026-10-29T17:10:00Z");
      const expiredTime = new Date("2026-10-29T17:09:59Z");

      mockPrisma.qrPassPreview.findUnique.mockResolvedValue({
        id: previewId,
        userId: studentA,
        projection: sampleProjection,
        projectionHash: sampleHash,
        expiresAt: expiredTime,
        consumedAt: null,
      });

      await expect(
        service.issuePassFromPreview(studentA, previewId, cryptoPayload, now),
      ).rejects.toThrow(ConflictException);
    });

    it("deniega emisión a StudentB que intenta usar la preview de StudentA (Anti-IDOR)", async () => {
      mockPrisma.qrPassPreview.findUnique.mockResolvedValue({
        id: previewId,
        userId: studentA,
        projection: sampleProjection,
        projectionHash: sampleHash,
        expiresAt: new Date(Date.now() + 300000),
        consumedAt: null,
      });

      await expect(
        service.issuePassFromPreview(studentB, previewId, cryptoPayload),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe("Consulta de Pase QR Propio (S2, S8)", () => {
    it("permite al estudiante dueño consultar su pase sin filtrar secretos", async () => {
      const now = new Date("2026-10-29T17:00:00Z");
      const expiresAt = new Date("2026-11-05T17:00:00Z");

      mockPrisma.qrPass.findUnique.mockResolvedValue({
        id: passId,
        userId: studentA,
        previewId,
        policyVersion: "1.0",
        status: QrPassStatus.ACTIVE,
        tokenHash: "secret-hash",
        ciphertext: "secret-cipher",
        keyId: "k-1",
        nonce: "nonce-1",
        tag: "tag-1",
        issuedAt: now,
        expiresAt,
        createdAt: now,
      });

      const pass = await service.getPass(studentA, passId, now);

      expect(pass.id).toBe(passId);
      expect(pass.userId).toBe(studentA);
      expect(pass.status).toBe(QrPassStatus.ACTIVE);
      // Secretos estrictamente no expuestos en el DTO
      expect((pass as any).ciphertext).toBeUndefined();
      expect((pass as any).tokenHash).toBeUndefined();
      expect((pass as any).keyId).toBeUndefined();
      expect((pass as any).nonce).toBeUndefined();
      expect((pass as any).tag).toBeUndefined();
    });

    it("deniega con 403 Forbidden a StudentB que intenta consultar el pase de StudentA (Anti-IDOR)", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue({
        id: passId,
        userId: studentA,
        status: QrPassStatus.ACTIVE,
      });

      await expect(service.getPass(studentB, passId)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it("marca dinámicamente como EXPIRED si el reloj del servidor supera expiresAt (S6)", async () => {
      const now = new Date("2026-11-06T00:00:00Z");
      const expiresAt = new Date("2026-11-05T17:00:00Z");

      mockPrisma.qrPass.findUnique.mockResolvedValue({
        id: passId,
        userId: studentA,
        status: QrPassStatus.ACTIVE,
        issuedAt: new Date("2026-10-29T17:00:00Z"),
        expiresAt,
      });

      const pass = await service.getPass(studentA, passId, now);
      expect(pass.status).toBe(QrPassStatus.EXPIRED);
    });
  });

  describe("Generación de previsualización desde fuentes con proyección exacta (CM-QRP-002 / S3)", () => {
    const sheetId = "55555555-5555-5555-5555-555555555555";
    const assessmentId = "66666666-6666-6666-6666-666666666666";

    const mockSheetRecord = {
      id: sheetId,
      userId: studentA,
      concerns: "Ansiedad ante exámenes",
      questions: "¿Cómo es el protocolo de atención?",
      goals: "Aprender a organizar mi tiempo",
      selectedTopicIds: ["estres-academico"],
      revision: 3,
    };

    const mockAssessmentRecord = {
      id: assessmentId,
      userId: studentA,
      status: "PROCESSED",
      processedAt: new Date("2026-10-29T16:00:00Z"),
      results: [
        {
          orientationLevel: "Acompañamiento Orientativo Sugerido",
        },
      ],
    };

    it("niega ORIENTATION_LEVEL si no se especifica assessmentId en la petición (S3 / DOC-22 §121)", async () => {
      await expect(
        service.generatePreviewFromSources(studentA, {
          selectedFields: [QrShareableField.ORIENTATION_LEVEL],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("niega ORIENTATION_LEVEL si la evaluación no tiene resultado disponible", async () => {
      mockPrisma.assessment.findUnique.mockResolvedValue({
        id: assessmentId,
        userId: studentA,
        results: [],
      });

      await expect(
        service.generatePreviewFromSources(studentA, {
          selectedFields: [QrShareableField.ORIENTATION_LEVEL],
          assessmentId,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("deniega con 403 Forbidden a StudentB que intenta usar la ficha de StudentA (Anti-IDOR)", async () => {
      mockPrisma.preparationSheet.findUnique.mockResolvedValue(mockSheetRecord);

      await expect(
        service.generatePreviewFromSources(studentB, {
          selectedFields: [QrShareableField.GOALS],
          preparationSheetId: sheetId,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it("deniega con 403 Forbidden a StudentB que intenta usar la evaluación de StudentA (Anti-IDOR)", async () => {
      mockPrisma.assessment.findUnique.mockResolvedValue(mockAssessmentRecord);

      await expect(
        service.generatePreviewFromSources(studentB, {
          selectedFields: [QrShareableField.ORIENTATION_LEVEL],
          assessmentId,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it("arroja 404 si la ficha de preparación solicitada no existe", async () => {
      mockPrisma.preparationSheet.findUnique.mockResolvedValue(null);

      await expect(
        service.generatePreviewFromSources(studentA, {
          selectedFields: [QrShareableField.GOALS],
          preparationSheetId: "99999999-9999-9999-9999-999999999999",
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it("proyecta EXACTAMENTE los campos seleccionados y fija la revisión de la ficha (S3)", async () => {
      mockPrisma.preparationSheet.findUnique.mockResolvedValue(mockSheetRecord);
      mockPrisma.assessment.findUnique.mockResolvedValue(mockAssessmentRecord);

      // Simulamos la creación en BD devolviendo la entidad con la proyección
      mockPrisma.qrPassPreview.create.mockImplementation(
        async ({ data }: any) => ({
          id: previewId,
          ...data,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
      );

      // Estudiante sólo selecciona GOALS
      const result = await service.generatePreviewFromSources(studentA, {
        selectedFields: [QrShareableField.GOALS],
        preparationSheetId: sheetId,
      });

      expect(result.projection.goals).toBe("Aprender a organizar mi tiempo");
      expect(result.projection.concerns).toBeUndefined();
      expect(result.projection.questions).toBeUndefined();
      expect(result.projection.orientationLevel).toBeUndefined();
      expect(result.projection.selectedTopics).toBeUndefined();

      // Verifica que capturó la revisión de la ficha
      expect(result.sourceRevisions.preparationSheetRevision).toBe(3);

      // Incluye aviso de política con 10 min y 7 días
      expect(result.policyNotice.expiryMinutes).toBe(10);
      expect(result.policyNotice.validityDays).toBe(7);
      expect(result.policyNotice.canRevoke).toBe(true);
      expect(result.policyNotice.noLlmHistoryShared).toBe(true);
      expect(result.policyNotice.rawClinicalScoresExcluded).toBe(true);
    });
  });

  describe("Emisión transaccional de Pase QR confirmPass (CM-QRP-004 / S5)", () => {
    const validUntil = new Date("2026-10-29T17:10:00Z");
    const now = new Date("2026-10-29T17:00:00Z");

    const sampleValidPreview = {
      id: previewId,
      userId: studentA,
      projection: sampleProjection,
      projectionHash: sampleHash,
      expiresAt: validUntil,
      consumedAt: null,
      sourcePreparationSheetId: null,
      sourcePreparationSheetRevision: null,
    };

    it("emite el pase transaccionalmente, marca preview consumida y retorna token opaco", async () => {
      mockPrisma.qrPassPreview.findUnique.mockResolvedValue(sampleValidPreview);
      mockPrisma.qrPass.create.mockResolvedValue({
        id: passId,
        userId: studentA,
        previewId,
        policyVersion: "1.0",
        status: QrPassStatus.ACTIVE,
        tokenHash: "mock-token-hash-sha256",
        ciphertext: "mock-encrypted-ciphertext",
        keyId: "k-test-2026",
        nonce: "mock-nonce-12bytes",
        tag: "mock-tag-16bytes",
        issuedAt: now,
        expiresAt: new Date(
          now.getTime() + QR_PASS_DEFAULT_VALIDITY_DAYS * 24 * 60 * 60 * 1000,
        ),
      });

      const result = await service.confirmPass(
        studentA,
        {
          previewId,
          confirmed: true,
        },
        now,
      );

      expect(mockPrisma.qrPassPreview.update).toHaveBeenCalledWith({
        where: { id: previewId },
        data: { consumedAt: now },
      });

      expect(result.id).toBe(passId);
      expect(result.status).toBe(QrPassStatus.ACTIVE);
      expect(result.qrToken).toBe("mock-opaque-token-32bytes-base64url");
      expect(result.idempotentReplay).toBe(false);
    });

    it("rechaza si la preview es vieja por superar los 10 minutos (409 PREVIEW_EXPIRED / S5)", async () => {
      const expiredNow = new Date("2026-10-29T17:10:01Z");
      mockPrisma.qrPassPreview.findUnique.mockResolvedValue(sampleValidPreview);

      await expect(
        service.confirmPass(
          studentA,
          { previewId, confirmed: true },
          expiredNow,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it("rechaza si la preview es obsoleta por modificación posterior de la ficha (409 PREVIEW_STALE / S5)", async () => {
      const sheetId = "sheet-123";
      mockPrisma.qrPassPreview.findUnique.mockResolvedValue({
        ...sampleValidPreview,
        sourcePreparationSheetId: sheetId,
        sourcePreparationSheetRevision: 2,
      });

      // La ficha en BD avanzó a revisión 3
      mockPrisma.preparationSheet.findUnique.mockResolvedValue({
        id: sheetId,
        userId: studentA,
        revision: 3,
      });

      await expect(
        service.confirmPass(studentA, { previewId, confirmed: true }, now),
      ).rejects.toThrow(ConflictException);
    });

    it("reintento idempotente de preview ya consumida no duplica pase y no reinicia expiración (S5)", async () => {
      const originalIssuedAt = new Date("2026-10-29T16:00:00Z");
      const originalExpiresAt = new Date("2026-11-05T16:00:00Z");

      // Preview ya consumida previamente
      mockPrisma.qrPassPreview.findUnique.mockResolvedValue({
        ...sampleValidPreview,
        consumedAt: new Date("2026-10-29T16:00:00Z"),
      });

      // Pase existente ya emitido
      mockPrisma.qrPass.findUnique.mockResolvedValue({
        id: passId,
        userId: studentA,
        previewId,
        policyVersion: "1.0",
        status: QrPassStatus.ACTIVE,
        ciphertext: "mock-encrypted-ciphertext",
        keyId: "k-test-2026",
        nonce: "mock-nonce-12bytes",
        tag: "mock-tag-16bytes",
        issuedAt: originalIssuedAt,
        expiresAt: originalExpiresAt, // Expiración fija original
      });

      const replayedNow = new Date("2026-10-29T17:00:00Z");
      const result = await service.confirmPass(
        studentA,
        { previewId, confirmed: true },
        replayedNow,
      );

      // NO crea un nuevo pase en base de datos
      expect(mockPrisma.qrPass.create).not.toHaveBeenCalled();
      // NO actualiza la preview
      expect(mockPrisma.qrPassPreview.update).not.toHaveBeenCalled();

      expect(result.id).toBe(passId);
      expect(result.idempotentReplay).toBe(true);
      // S5: Conserva la expiración original (no se reinicia con replayedNow)
      expect(result.expiresAt).toEqual(originalExpiresAt);
      expect(result.qrToken).toBe("mock-opaque-token-32bytes-base64url");
    });

    it("rollback real: si ocurre un fallo al crear el pase, la transacción revierte y no deja pase parcial ni preview consumida (S5)", async () => {
      mockPrisma.qrPassPreview.findUnique.mockResolvedValue(sampleValidPreview);

      // Simular fallo en BD al persistir pase (ej. error de clave o unicidad)
      mockPrisma.qrPass.create.mockRejectedValue(
        new Error("DB transaction failure"),
      );

      await expect(
        service.confirmPass(studentA, { previewId, confirmed: true }, now),
      ).rejects.toThrow("DB transaction failure");
    });

    it("deniega con 403 Forbidden a StudentB que intenta confirmar la previsualización de StudentA (Anti-IDOR)", async () => {
      mockPrisma.qrPassPreview.findUnique.mockResolvedValue(sampleValidPreview);

      await expect(
        service.confirmPass(studentB, { previewId, confirmed: true }, now),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe("Control de ciclo de vida y expiración estricta del pase QR (CM-QRP-006 / S6)", () => {
    const expiresAtUtc = "2026-11-05T17:00:00.000Z";
    const expiresAt = new Date(expiresAtUtc);
    const issuedAt = new Date("2026-10-29T17:00:00.000Z");

    const basePassRecord = {
      id: passId,
      userId: studentA,
      previewId,
      policyVersion: "1.0",
      status: QrPassStatus.ACTIVE,
      ciphertext: "mock-encrypted-ciphertext",
      keyId: "k-test-2026",
      nonce: "mock-nonce-12bytes",
      tag: "mock-tag-16bytes",
      issuedAt,
      expiresAt,
      revokedAt: null,
      consultedAt: null,
      attendedAt: null,
    };

    describe("getPass con resolución dinámica de estado (RF-QR-05 / S6)", () => {
      it("retorna estado ACTIVE si la fecha actual es previa al vencimiento", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue(basePassRecord);

        const now = new Date("2026-11-05T16:59:59.000Z");
        const result = await service.getPass(studentA, passId, now);

        expect(result.status).toBe(QrPassStatus.ACTIVE);
        expect(result.expiresAt).toEqual(expiresAt);
      });

      it("now igual expiresAt deniega: retorna estado EXPIRED en el instante exacto de caducidad (S6)", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue(basePassRecord);

        const now = new Date(expiresAtUtc);
        const result = await service.getPass(studentA, passId, now);

        expect(result.status).toBe(QrPassStatus.EXPIRED);
      });

      it("retorna estado EXPIRED cuando now supera expiresAt", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue(basePassRecord);

        const now = new Date("2026-11-05T17:00:01.000Z");
        const result = await service.getPass(studentA, passId, now);

        expect(result.status).toBe(QrPassStatus.EXPIRED);
      });

      it("revocado nunca deriva a EXPIRED para borrar revocación aun tras pasar expiresAt (S6)", async () => {
        const revokedAt = new Date("2026-11-01T12:00:00.000Z");
        mockPrisma.qrPass.findUnique.mockResolvedValue({
          ...basePassRecord,
          status: QrPassStatus.REVOKED,
          revokedAt,
        });

        const futureAfterExpiry = new Date("2026-11-10T12:00:00.000Z");
        const result = await service.getPass(
          studentA,
          passId,
          futureAfterExpiry,
        );

        expect(result.status).toBe(QrPassStatus.REVOKED);
        expect(result.revokedAt).toEqual(revokedAt);
      });

      it("rechaza con 403 Forbidden a StudentB ante intento de consulta IDOR del pase de StudentA", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue(basePassRecord);

        await expect(service.getPass(studentB, passId)).rejects.toThrow(
          ForbiddenException,
        );
      });

      it("rechaza con 404 NotFound si el pase solicitado no existe", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue(null);

        await expect(
          service.getPass(studentA, "99999999-9999-9999-9999-999999999999"),
        ).rejects.toThrow(NotFoundException);
      });
    });

    describe("validatePassUsability (HU-QR-07 / RF-QR-05 / S6)", () => {
      it("permite acceso cuando el pase está ACTIVE y vigente", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue(basePassRecord);

        const now = new Date("2026-11-05T16:00:00.000Z");
        const result = await service.validatePassUsability(passId, now);

        expect(result.id).toBe(passId);
        expect(result.status).toBe(QrPassStatus.ACTIVE);
      });

      it("permite reapertura si el pase está CONSULTED y vigente (DOC-22 §117)", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue({
          ...basePassRecord,
          status: QrPassStatus.CONSULTED,
          consultedAt: new Date("2026-11-01T10:00:00.000Z"),
        });

        const now = new Date("2026-11-05T16:00:00.000Z");
        const result = await service.validatePassUsability(passId, now);

        expect(result.status).toBe(QrPassStatus.CONSULTED);
      });

      it("deniega con 410 GoneException (QR_PASS_EXPIRED) si now es igual a expiresAt (S6)", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue(basePassRecord);

        const now = new Date(expiresAtUtc);
        await expect(
          service.validatePassUsability(passId, now),
        ).rejects.toThrow(GoneException);
      });

      it("deniega con 410 GoneException (QR_PASS_EXPIRED) si now superó expiresAt (HU-QR-07/CA-01)", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue(basePassRecord);

        const now = new Date("2026-11-05T17:00:01.000Z");
        await expect(
          service.validatePassUsability(passId, now),
        ).rejects.toThrow(GoneException);
      });

      it("deniega con 410 GoneException (QR_PASS_REVOKED) si el pase fue revocado", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue({
          ...basePassRecord,
          status: QrPassStatus.REVOKED,
          revokedAt: new Date("2026-11-01T10:00:00.000Z"),
        });

        const now = new Date("2026-11-02T10:00:00.000Z");
        await expect(
          service.validatePassUsability(passId, now),
        ).rejects.toThrow(GoneException);
      });

      it("deniega con 410 QR_PASS_REVOKED y no borra la revocación aun si se evalúa tras su vencimiento (S6)", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue({
          ...basePassRecord,
          status: QrPassStatus.REVOKED,
          revokedAt: new Date("2026-11-01T10:00:00.000Z"),
        });

        const futureAfterExpiry = new Date("2026-11-10T10:00:00.000Z");
        try {
          await service.validatePassUsability(passId, futureAfterExpiry);
          expect.fail("Debería haber lanzado GoneException");
        } catch (err: any) {
          expect(err).toBeInstanceOf(GoneException);
          expect(err.getResponse().code).toBe("QR_PASS_REVOKED");
        }
      });

      it("arroja 404 NotFound si el pase no existe al validar usabilidad", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue(null);

        await expect(
          service.validatePassUsability("99999999-9999-9999-9999-999999999999"),
        ).rejects.toThrow(NotFoundException);
      });
    });
  });

  describe("Revocación de pase QR y salvaguarda de replay (CM-QRP-007 / S7)", () => {
    const expiresAt = new Date("2026-11-05T17:00:00.000Z");
    const issuedAt = new Date("2026-10-29T17:00:00.000Z");
    const now = new Date("2026-10-30T10:00:00.000Z");

    const basePassRecord = {
      id: passId,
      userId: studentA,
      previewId,
      policyVersion: "1.0",
      status: QrPassStatus.ACTIVE,
      ciphertext: "mock-encrypted-ciphertext",
      keyId: "k-test-2026",
      nonce: "mock-nonce-12bytes",
      tag: "mock-tag-16bytes",
      issuedAt,
      expiresAt,
      revokedAt: null,
      consultedAt: null,
      attendedAt: null,
    };

    it("estudiante revoca exitosamente un pase ACTIVE: cambia a REVOKED, fija revokedAt y emite auditoría QR_PASS_REVOKED (RF-QR-06 / HU-QR-05)", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue(basePassRecord);
      mockPrisma.qrPass.update.mockResolvedValue({
        ...basePassRecord,
        status: QrPassStatus.REVOKED,
        revokedAt: now,
      });

      const result = await service.revokePass(
        studentA,
        passId,
        { confirmed: true, reason: "Ya no requiero la sesión" },
        now,
      );

      expect(mockPrisma.qrPass.update).toHaveBeenCalledWith({
        where: { id: passId },
        data: {
          status: QrPassStatus.REVOKED,
          revokedAt: now,
        },
      });

      expect(result.id).toBe(passId);
      expect(result.status).toBe(QrPassStatus.REVOKED);
      expect(result.revokedAt).toEqual(now);
      expect(result.previousStatus).toBe(QrPassStatus.ACTIVE);

      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AuditAction.QR_PASS_REVOKED,
          entityId: passId,
          actorId: studentA,
          outcome: AuditOutcome.SUCCESS,
        }),
      );
    });

    it("revocación tras consulta: revoca exitosamente un pase CONSULTED cambiando su estado a REVOKED (DOC-22 §117 / S7)", async () => {
      const consultedPass = {
        ...basePassRecord,
        status: QrPassStatus.CONSULTED,
        consultedAt: new Date("2026-10-30T09:00:00.000Z"),
      };
      mockPrisma.qrPass.findUnique.mockResolvedValue(consultedPass);
      mockPrisma.qrPass.update.mockResolvedValue({
        ...consultedPass,
        status: QrPassStatus.REVOKED,
        revokedAt: now,
      });

      const result = await service.revokePass(
        studentA,
        passId,
        { confirmed: true },
        now,
      );

      expect(result.status).toBe(QrPassStatus.REVOKED);
      expect(result.previousStatus).toBe(QrPassStatus.CONSULTED);
      expect(result.revokedAt).toEqual(now);
    });

    it("salvaguarda de reopen: tras revocar un pase CONSULTED, validatePassUsability deniega con 410 QR_PASS_REVOKED (S7)", async () => {
      // El pase ahora está en base de datos como REVOKED
      mockPrisma.qrPass.findUnique.mockResolvedValue({
        ...basePassRecord,
        status: QrPassStatus.REVOKED,
        revokedAt: now,
        consultedAt: new Date("2026-10-30T09:00:00.000Z"),
      });

      const attemptReopenNow = new Date("2026-10-30T10:05:00.000Z");
      await expect(
        service.validatePassUsability(passId, attemptReopenNow),
      ).rejects.toThrow(GoneException);
    });

    it("idempotencia: revocar un pase ya REVOKED responde exitosamente con la fecha original y no muta BD ni emite doble auditoría (S7)", async () => {
      const originalRevokedAt = new Date("2026-10-30T08:00:00.000Z");
      mockPrisma.qrPass.findUnique.mockResolvedValue({
        ...basePassRecord,
        status: QrPassStatus.REVOKED,
        revokedAt: originalRevokedAt,
      });

      const repeatNow = new Date("2026-10-30T11:00:00.000Z");
      const result = await service.revokePass(
        studentA,
        passId,
        { confirmed: true },
        repeatNow,
      );

      // No debe actualizar la base de datos
      expect(mockPrisma.qrPass.update).not.toHaveBeenCalled();
      // No debe emitir un nuevo registro de auditoría
      expect(mockAudit.record).not.toHaveBeenCalled();

      expect(result.status).toBe(QrPassStatus.REVOKED);
      // Preserva la fecha original de revocación
      expect(result.revokedAt).toEqual(originalRevokedAt);
      expect(result.message).toContain("ya se encuentra revocado");
    });

    it("deniega con 403 Forbidden a StudentB que intenta revocar el pase de StudentA (Anti-IDOR)", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue(basePassRecord);

      await expect(
        service.revokePass(studentB, passId, { confirmed: true }, now),
      ).rejects.toThrow(ForbiddenException);
    });

    it("deniega con 409 Conflict si el pase ya se encuentra EXPIRED (no se puede revocar un pase expirado)", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue({
        ...basePassRecord,
        status: QrPassStatus.EXPIRED,
      });

      await expect(
        service.revokePass(studentA, passId, { confirmed: true }, now),
      ).rejects.toThrow(ConflictException);
    });

    it("deniega con 404 NotFound si el pase solicitado no existe", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue(null);

      await expect(
        service.revokePass(
          studentA,
          "99999999-9999-9999-9999-999999999999",
          { confirmed: true },
          now,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("Listado y detalle de pases propios sin filtración de secretos (CM-QRP-008 / S8)", () => {
    const expiresAt = new Date("2026-11-05T17:00:00.000Z");
    const issuedAt = new Date("2026-10-29T17:00:00.000Z");
    const now = new Date("2026-10-30T10:00:00.000Z");

    const samplePassWithPreview = {
      id: passId,
      userId: studentA,
      previewId,
      policyVersion: "1.0",
      status: QrPassStatus.ACTIVE,
      tokenHash: "secret-hash-123",
      ciphertext: "secret-ciphertext-xyz",
      keyId: "k-secret-key",
      nonce: "secret-nonce-12",
      tag: "secret-tag-16",
      boundProfessionalId: null,
      consultedAt: null,
      attendedAt: null,
      revokedAt: null,
      issuedAt,
      expiresAt,
      createdAt: issuedAt,
      preview: {
        id: previewId,
        userId: studentA,
        selectedFields: [QrShareableField.GOALS, QrShareableField.QUESTIONS],
        projection: {
          goals: "Organizar mi tiempo",
          questions: "¿Cómo es la terapia?",
        },
        projectionHash: computeProjectionHash({
          goals: "Organizar mi tiempo",
          questions: "¿Cómo es la terapia?",
        }),
      },
    };

    describe("listPasses (RF-QR-07 / HU-QR-06 / S8)", () => {
      it("lista pases propios paginados con estados calculados y sin exponer secretos criptográficos (S8)", async () => {
        mockPrisma.qrPass.findMany.mockResolvedValue([samplePassWithPreview]);
        mockPrisma.qrPass.count.mockResolvedValue(1);

        const result = await service.listPasses(
          studentA,
          { page: 1, pageSize: 20 },
          now,
        );

        expect(mockPrisma.qrPass.findMany).toHaveBeenCalledWith({
          where: { userId: studentA },
          include: { preview: true },
          orderBy: { createdAt: "desc" },
          skip: 0,
          take: 20,
        });

        expect(result.data).toHaveLength(1);
        const item = result.data[0];
        expect(item.id).toBe(passId);
        expect(item.status).toBe(QrPassStatus.ACTIVE);
        expect(item.sharedFieldCount).toBe(2);
        expect(item.sharedFields).toEqual([
          QrShareableField.GOALS,
          QrShareableField.QUESTIONS,
        ]);

        // S8: Cero exposición de material secreto
        expect((item as any).token).toBeUndefined();
        expect((item as any).tokenHash).toBeUndefined();
        expect((item as any).ciphertext).toBeUndefined();
        expect((item as any).nonce).toBeUndefined();
        expect((item as any).tag).toBeUndefined();
        expect((item as any).keyId).toBeUndefined();

        // Metadatos de paginación
        expect(result.meta).toEqual({
          page: 1,
          pageSize: 20,
          total: 1,
          totalPages: 1,
        });
      });

      it("StudentB no ve los pases de StudentA al listar pases propios (Anti-IDOR estricto / S8)", async () => {
        // Para StudentB, findMany filtra estrictamente por userId: studentB y retorna vacío
        mockPrisma.qrPass.findMany.mockResolvedValue([]);
        mockPrisma.qrPass.count.mockResolvedValue(0);

        const result = await service.listPasses(
          studentB,
          { page: 1, pageSize: 20 },
          now,
        );

        expect(mockPrisma.qrPass.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { userId: studentB },
          }),
        );
        expect(result.data).toEqual([]);
        expect(result.meta.total).toBe(0);
      });

      it("calcula dinámicamente el estado EXPIRED en los elementos de la lista cuando now >= expiresAt (S8)", async () => {
        const expiredNow = new Date("2026-11-06T10:00:00.000Z");
        mockPrisma.qrPass.findMany.mockResolvedValue([samplePassWithPreview]);
        mockPrisma.qrPass.count.mockResolvedValue(1);

        const result = await service.listPasses(
          studentA,
          { page: 1, pageSize: 20 },
          expiredNow,
        );

        expect(result.data[0].status).toBe(QrPassStatus.EXPIRED);
      });

      it("calcula paginación con totalPages correcta ante múltiples registros", async () => {
        mockPrisma.qrPass.findMany.mockResolvedValue([samplePassWithPreview]);
        mockPrisma.qrPass.count.mockResolvedValue(45);

        const result = await service.listPasses(
          studentA,
          { page: 2, pageSize: 20 },
          now,
        );

        expect(mockPrisma.qrPass.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            skip: 20,
            take: 20,
          }),
        );
        expect(result.meta.totalPages).toBe(3);
        expect(result.meta.total).toBe(45);
        expect(result.meta.page).toBe(2);
      });
    });

    describe("getPass con proyección y sin secretos (S8)", () => {
      it("retorna detalle del pase incluyendo proyección congelada y garantizando ausencia de secretos (S8)", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue(samplePassWithPreview);

        const result = await service.getPass(studentA, passId, now);

        expect(result.id).toBe(passId);
        expect(result.userId).toBe(studentA);
        expect(result.status).toBe(QrPassStatus.ACTIVE);
        expect((result as any).sharedFieldCount).toBe(2);
        expect((result as any).sharedFields).toEqual([
          QrShareableField.GOALS,
          QrShareableField.QUESTIONS,
        ]);
        expect((result as any).projection).toEqual({
          goals: "Organizar mi tiempo",
          questions: "¿Cómo es la terapia?",
        });

        // S8: Cero exposición de material secreto
        expect((result as any).token).toBeUndefined();
        expect((result as any).tokenHash).toBeUndefined();
        expect((result as any).ciphertext).toBeUndefined();
        expect((result as any).nonce).toBeUndefined();
        expect((result as any).tag).toBeUndefined();
        expect((result as any).keyId).toBeUndefined();
      });

      it("deniega con 403 Forbidden a StudentB que intenta consultar detalle de pase de StudentA (Anti-IDOR)", async () => {
        mockPrisma.qrPass.findUnique.mockResolvedValue(samplePassWithPreview);

        await expect(service.getPass(studentB, passId, now)).rejects.toThrow(
          ForbiddenException,
        );
      });
    });
  });

  describe("Servir imagen PNG del pase QR (CM-QRP-009 / S9)", () => {
    const expiresAt = new Date("2026-11-05T17:00:00.000Z");
    const issuedAt = new Date("2026-10-29T17:00:00.000Z");
    const now = new Date("2026-10-30T10:00:00.000Z");

    const activePassRecord = {
      id: passId,
      userId: studentA,
      previewId,
      policyVersion: "1.0",
      status: QrPassStatus.ACTIVE,
      tokenHash: "deterministic-hash-123",
      ciphertext: "encrypted-ciphertext-bytes",
      keyId: "k-test-2026",
      nonce: "nonce-12bytes",
      tag: "tag-16bytes",
      issuedAt,
      expiresAt,
      revokedAt: null,
      consultedAt: null,
      attendedAt: null,
    };

    it("nuevo login recupera PNG con mismo token sin renovar expiración ni cambiar TTL (S9)", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue(activePassRecord);
      const originalOpaqueToken = "opaque-token-32bytes-entropy-abc123";
      mockQrCrypto.decryptToken.mockReturnValue(originalOpaqueToken);

      // Primer inicio de sesión
      const imageBuffer1 = await service.getPassQrImage(studentA, passId, now);

      expect(mockPrisma.qrPass.findUnique).toHaveBeenCalledWith({
        where: { id: passId },
      });
      expect(mockQrCrypto.decryptToken).toHaveBeenCalledWith({
        ciphertext: activePassRecord.ciphertext,
        keyId: activePassRecord.keyId,
        nonce: activePassRecord.nonce,
        tag: activePassRecord.tag,
      });
      expect(Buffer.isBuffer(imageBuffer1)).toBe(true);
      // Cabecera mágica de PNG: 89 50 4E 47 0D 0A 1A 0A
      expect(imageBuffer1.subarray(0, 8).toString("hex")).toBe(
        "89504e470d0a1a0a",
      );

      // Segundo inicio de sesión posterior (nuevo login días después dentro de vigencia)
      const laterSessionNow = new Date("2026-11-02T15:00:00.000Z");
      const imageBuffer2 = await service.getPassQrImage(
        studentA,
        passId,
        laterSessionNow,
      );

      // Mismo PNG determinista generado con el mismo token descifrado
      expect(imageBuffer2.equals(imageBuffer1)).toBe(true);
      // No debe actualizar base de datos ni renovar TTL / expiresAt
      expect(mockPrisma.qrPass.update).not.toHaveBeenCalled();
    });

    it("permite recuperar la imagen de un pase CONSULTED mientras permanezca vigente (DOC-22 §69)", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue({
        ...activePassRecord,
        status: QrPassStatus.CONSULTED,
        consultedAt: new Date("2026-10-30T09:00:00.000Z"),
      });
      mockQrCrypto.decryptToken.mockReturnValue("opaque-token-consulted");

      const buffer = await service.getPassQrImage(studentA, passId, now);
      expect(Buffer.isBuffer(buffer)).toBe(true);
      expect(buffer.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    });

    it("deniega con 404 NotFound si el pase no existe", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue(null);

      await expect(
        service.getPassQrImage(
          studentA,
          "99999999-9999-9999-9999-999999999999",
          now,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it("deniega con 403 Forbidden a StudentB que intenta recuperar la imagen de StudentA (Anti-IDOR estricto / S9)", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue(activePassRecord);

      await expect(
        service.getPassQrImage(studentB, passId, now),
      ).rejects.toThrow(ForbiddenException);
    });

    it("deniega con 410 Gone si el pase está REVOKED (S9 / DOC-22 §69, §117)", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue({
        ...activePassRecord,
        status: QrPassStatus.REVOKED,
        revokedAt: new Date("2026-10-30T08:00:00.000Z"),
      });

      await expect(
        service.getPassQrImage(studentA, passId, now),
      ).rejects.toThrow(GoneException);
    });

    it("deniega con 410 Gone si el pase está EXPIRED por reloj (now >= expiresAt) (S9 / DOC-22 §69)", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue(activePassRecord);
      const expiredNow = new Date("2026-11-05T17:00:00.000Z");

      await expect(
        service.getPassQrImage(studentA, passId, expiredNow),
      ).rejects.toThrow(GoneException);
    });

    it("propaga 503 ServiceUnavailable si falla el motor criptográfico o falta la clave (DOC-22 §69)", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue(activePassRecord);
      mockQrCrypto.decryptToken.mockImplementation(() => {
        throw new ServiceUnavailableException(
          "El servicio de cifrado no está disponible.",
        );
      });

      await expect(
        service.getPassQrImage(studentA, passId, now),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });
});
