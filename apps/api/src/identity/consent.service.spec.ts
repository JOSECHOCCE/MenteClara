import { describe, it, expect, beforeEach, vi } from "vitest";
import { NotFoundException } from "@nestjs/common";
import { ConsentService } from "./consent.service.js";
import { PrismaService } from "../infrastructure/prisma/prisma.service.js";
import { AuditService } from "../common/audit/audit.service.js";
import {
  ConsentCode,
  ConsentStatus,
  ConsentVersionStatus,
  AuditAction,
  UserRole,
} from "@campusmente/contracts";

describe("ConsentService (CM-IDN-009 / RF-AUTH-06, RNF-PRI-02, HU-AUTH-04)", () => {
  let service: ConsentService;
  let mockPrisma: any;
  let mockAudit: any;

  const mockActiveVersions = [
    {
      id: "v-general-1",
      code: ConsentCode.GENERAL_PRIVACY,
      version: "1.0",
      title: "Términos Generales de Privacidad",
      description: "Tratamiento de datos personales",
      contentMarkdown: "Texto legal v1.0",
      requiredFor: ["ASSESSMENT", "QR"],
      status: ConsentVersionStatus.PUBLISHED,
      effectiveFrom: new Date("2026-09-01"),
      effectiveTo: null,
    },
    {
      id: "v-llm-1",
      code: ConsentCode.LLM_LIMITS,
      version: "1.0",
      title: "Aviso de Límites del Copiloto",
      description: "Límites éticos del asistente",
      contentMarkdown: "Texto límites LLM v1.0",
      requiredFor: ["ORIENTATION_LLM"],
      status: ConsentVersionStatus.PUBLISHED,
      effectiveFrom: new Date("2026-09-01"),
      effectiveTo: null,
    },
    {
      id: "v-qr-1",
      code: ConsentCode.QR_SHARING,
      version: "1.0",
      title: "Consentimiento para Compartir Pase QR",
      description: "Visualización para profesionales",
      contentMarkdown: "Texto QR v1.0",
      requiredFor: ["QR_PASS"],
      status: ConsentVersionStatus.PUBLISHED,
      effectiveFrom: new Date("2026-09-01"),
      effectiveTo: null,
    },
  ];

  beforeEach(() => {
    mockPrisma = {
      consentVersion: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      userConsent: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
    };

    mockAudit = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    service = new ConsentService(
      mockPrisma as PrismaService,
      mockAudit as AuditService,
    );
  });

  describe("getActiveConsents y getUserConsentSummary", () => {
    it("debe retornar todas las versiones vigentes marcando accepted=false si el usuario no tiene consentimientos (HU-AUTH-04/CA-01)", async () => {
      mockPrisma.consentVersion.findMany.mockResolvedValue(mockActiveVersions);
      mockPrisma.userConsent.findMany.mockResolvedValue([]);

      const result = await service.getActiveConsents("user-estudiante-1");

      expect(result).toHaveLength(3);
      expect(result.every((r) => r.accepted === false)).toBe(true);
      expect(result.every((r) => r.acceptedAt === null)).toBe(true);
    });

    it("debe reflejar consentimientos aceptados vigentes para el usuario autenticado (RF-AUTH-06/CA-02, HU-AUTH-04/CA-02)", async () => {
      mockPrisma.consentVersion.findMany.mockResolvedValue(mockActiveVersions);
      mockPrisma.userConsent.findMany.mockResolvedValue([
        {
          id: "uc-1",
          userId: "user-estudiante-1",
          consentVersionId: "v-general-1",
          status: ConsentStatus.ACCEPTED,
          acceptedAt: new Date("2026-10-01T12:00:00Z"),
        },
      ]);

      const result = await service.getActiveConsents("user-estudiante-1");

      const general = result.find(
        (r) => r.code === ConsentCode.GENERAL_PRIVACY,
      );
      expect(general?.accepted).toBe(true);
      expect(general?.acceptedAt).toEqual(new Date("2026-10-01T12:00:00Z"));

      const llm = result.find((r) => r.code === ConsentCode.LLM_LIMITS);
      expect(llm?.accepted).toBe(false);
    });

    it("exige nueva aceptación ante cambio material de versión (RF-AUTH-06/CA-03, RNF-PRI-02/CA-02)", async () => {
      // Supongamos que GENERAL_PRIVACY fue actualizado materialmente a 2.0
      const versionsWithV2 = [
        { ...mockActiveVersions[0], id: "v-general-2", version: "2.0" },
        mockActiveVersions[1],
        mockActiveVersions[2],
      ];
      mockPrisma.consentVersion.findMany.mockResolvedValue(versionsWithV2);

      // El usuario solo tiene aceptada la versión histórica 1.0 (v-general-1)
      mockPrisma.userConsent.findMany.mockResolvedValue([
        {
          id: "uc-old",
          userId: "user-estudiante-1",
          consentVersionId: "v-general-1", // ID de la versión anterior
          status: ConsentStatus.ACCEPTED,
          acceptedAt: new Date("2026-09-15T10:00:00Z"),
        },
      ]);

      const result = await service.getActiveConsents("user-estudiante-1");

      const general = result.find(
        (r) => r.code === ConsentCode.GENERAL_PRIVACY,
      );
      expect(general?.version).toBe("2.0");
      expect(general?.accepted).toBe(false); // No está aceptada la 2.0 vigente!
    });

    it("debe calcular el resumen estructurado de consentimientos del usuario (getUserConsentSummary)", async () => {
      mockPrisma.consentVersion.findMany.mockResolvedValue(mockActiveVersions);
      mockPrisma.userConsent.findMany.mockResolvedValue([
        {
          id: "uc-1",
          userId: "user-estudiante-1",
          consentVersionId: "v-general-1",
          status: ConsentStatus.ACCEPTED,
          acceptedAt: new Date("2026-10-01T12:00:00Z"),
        },
        {
          id: "uc-2",
          userId: "user-estudiante-1",
          consentVersionId: "v-llm-1",
          status: ConsentStatus.ACCEPTED,
          acceptedAt: new Date("2026-10-01T12:05:00Z"),
        },
      ]);

      const summary = await service.getUserConsentSummary("user-estudiante-1");

      expect(summary.generalAccepted).toBe(true);
      expect(summary.llmAccepted).toBe(true);
      expect(summary.qrSharingAccepted).toBe(false);
      expect(summary.consents).toHaveLength(3);
    });
  });

  describe("acceptConsent", () => {
    it("debe registrar una aceptación exitosa con fecha y generar evento de auditoría append-only (RF-AUTH-06/CA-02, RNF-PRI-02/CA-01)", async () => {
      const targetVersion = mockActiveVersions[0];
      mockPrisma.consentVersion.findUnique.mockResolvedValue(targetVersion);
      mockPrisma.userConsent.findUnique.mockResolvedValue(null); // No existe previamente

      const createdDate = new Date();
      mockPrisma.userConsent.create.mockResolvedValue({
        id: "uc-new-uuid",
        userId: "user-estudiante-1",
        consentVersionId: targetVersion.id,
        status: ConsentStatus.ACCEPTED,
        acceptedAt: createdDate,
      });

      const result = await service.acceptConsent(
        "user-estudiante-1",
        { consentCode: ConsentCode.GENERAL_PRIVACY, version: "1.0" },
        "ip-hash-test",
        UserRole.STUDENT,
      );

      expect(result.consentCode).toBe(ConsentCode.GENERAL_PRIVACY);
      expect(result.version).toBe("1.0");
      expect(result.status).toBe(ConsentStatus.ACCEPTED);
      expect(result.acceptedAt).toEqual(createdDate);

      expect(mockPrisma.userConsent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: "user-estudiante-1",
            consentVersionId: targetVersion.id,
            status: ConsentStatus.ACCEPTED,
            source: "WEB",
            ipHash: "ip-hash-test",
          }),
        }),
      );

      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AuditAction.CONSENT_ACCEPTED,
          entityType: "user_consents",
          entityId: "uc-new-uuid",
          actorId: "user-estudiante-1",
          actorRole: UserRole.STUDENT,
        }),
      );
    });

    it("idempotencia: un duplicado no altera la fecha histórica original de aceptación (criterio de aceptación CM-IDN-009)", async () => {
      const targetVersion = mockActiveVersions[0];
      const historicalDate = new Date("2026-09-20T08:30:00Z");

      mockPrisma.consentVersion.findUnique.mockResolvedValue(targetVersion);
      mockPrisma.userConsent.findUnique.mockResolvedValue({
        id: "uc-existing-uuid",
        userId: "user-estudiante-1",
        consentVersionId: targetVersion.id,
        status: ConsentStatus.ACCEPTED,
        acceptedAt: historicalDate,
      });

      const result = await service.acceptConsent(
        "user-estudiante-1",
        { consentCode: ConsentCode.GENERAL_PRIVACY, version: "1.0" },
        "ip-hash-test",
      );

      expect(result.status).toBe(ConsentStatus.ACCEPTED);
      expect(result.acceptedAt).toEqual(historicalDate); // Fecha histórica preservada intacta!
      expect(mockPrisma.userConsent.create).not.toHaveBeenCalled();
      expect(mockPrisma.userConsent.update).not.toHaveBeenCalled();
    });

    it("debe actualizar el estado a ACCEPTED si el consentimiento estaba previamente REVOKED", async () => {
      const targetVersion = mockActiveVersions[0];
      mockPrisma.consentVersion.findUnique.mockResolvedValue(targetVersion);
      mockPrisma.userConsent.findUnique.mockResolvedValue({
        id: "uc-revoked-uuid",
        userId: "user-estudiante-1",
        consentVersionId: targetVersion.id,
        status: ConsentStatus.REVOKED,
        acceptedAt: new Date("2026-09-01"),
        revokedAt: new Date("2026-09-10"),
      });

      const updatedDate = new Date();
      mockPrisma.userConsent.update.mockResolvedValue({
        id: "uc-revoked-uuid",
        userId: "user-estudiante-1",
        consentVersionId: targetVersion.id,
        status: ConsentStatus.ACCEPTED,
        acceptedAt: updatedDate,
        revokedAt: null,
      });

      const result = await service.acceptConsent(
        "user-estudiante-1",
        { consentCode: ConsentCode.GENERAL_PRIVACY, version: "1.0" },
        "ip-hash-test",
      );

      expect(result.status).toBe(ConsentStatus.ACCEPTED);
      expect(mockPrisma.userConsent.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "uc-revoked-uuid" },
          data: expect.objectContaining({
            status: ConsentStatus.ACCEPTED,
            revokedAt: null,
          }),
        }),
      );
    });

    it("debe rechazar con NotFoundException si la versión no existe o no está publicada", async () => {
      mockPrisma.consentVersion.findUnique.mockResolvedValue(null);

      await expect(
        service.acceptConsent("user-estudiante-1", {
          consentCode: "VERSION_FANTASMA",
          version: "9.9",
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
