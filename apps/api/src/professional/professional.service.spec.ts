import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
  GoneException,
  BadRequestException,
} from "@nestjs/common";
import {
  UserRole,
  AccountStatus,
  QrPassStatus,
  QrShareableField,
  type AuthenticatedUser,
  AuditAction,
  AuditOutcome,
  hashQrToken,
  computeProjectionHash,
  assertConsultResponseHasNoSecrets,
  PROFESSIONAL_QR_CONSULT_WARNING_NOTICE,
} from "@campusmente/contracts";
import { ProfessionalService } from "./professional.service";

describe("ProfessionalService (CM-PSY-001 / S1)", () => {
  let service: ProfessionalService;
  let mockPrisma: any;
  let mockAudit: any;

  const activePsychologist: AuthenticatedUser = {
    id: "prof-1111-1111-1111-111111111111",
    email: "psicologo@unsch.edu.pe",
    role: UserRole.PSYCHOLOGIST,
    roles: [UserRole.PSYCHOLOGIST],
    status: AccountStatus.ACTIVE,
  };

  const studentUser: AuthenticatedUser = {
    id: "stud-2222-2222-2222-222222222222",
    email: "estudiante@unsch.edu.pe",
    role: UserRole.STUDENT,
    roles: [UserRole.STUDENT],
    status: AccountStatus.ACTIVE,
  };

  const adminUser: AuthenticatedUser = {
    id: "admin-3333-3333-3333-333333333333",
    email: "admin@unsch.edu.pe",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
    status: AccountStatus.ACTIVE,
  };

  const suspendedPsychologist: AuthenticatedUser = {
    id: "prof-4444-4444-4444-444444444444",
    email: "suspendido@unsch.edu.pe",
    role: UserRole.PSYCHOLOGIST,
    roles: [UserRole.PSYCHOLOGIST],
    status: AccountStatus.SUSPENDED,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockPrisma = {
      user: {
        findUnique: vi.fn(),
      },
      qrPass: {
        findUnique: vi.fn(),
        updateMany: vi.fn(),
        update: vi.fn(),
      },
      $transaction: vi.fn(async (callback) => callback(mockPrisma)),
    };

    mockAudit = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    service = new ProfessionalService(mockPrisma, mockAudit);
  });

  describe("getProfile (RF-PSY-01 / HU-PSY-01)", () => {
    it("permite a un psicólogo activo consultar su perfil profesional y registra evento de auditoría (HU-PSY-01/CA-01, RF-PSY-01/CA-03)", async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: activePsychologist.id,
        email: activePsychologist.email,
        fullName: "Lic. Psicólogo UNSCH",
        status: AccountStatus.ACTIVE,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        userRoles: [
          { role: { code: UserRole.PSYCHOLOGIST } },
        ],
      });

      const profile = await service.getProfile(activePsychologist);

      expect(profile).toBeDefined();
      expect(profile.id).toBe(activePsychologist.id);
      expect(profile.email).toBe(activePsychologist.email);
      expect(profile.roles).toContain(UserRole.PSYCHOLOGIST);
      expect(profile.status).toBe(AccountStatus.ACTIVE);

      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AuditAction.PROFESSIONAL_ACCESS_VERIFIED,
          actorId: activePsychologist.id,
          actorRole: UserRole.PSYCHOLOGIST,
          outcome: AuditOutcome.SUCCESS,
        }),
      );
    });

    it("deniega acceso con 403 Forbidden a un estudiante que intenta acceder al servicio profesional (RF-PSY-01/CA-01, HU-PSY-01/CA-02)", async () => {
      await expect(service.getProfile(studentUser)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it("deniega acceso con 403 Forbidden a un administrador sin rol de psicólogo (S1)", async () => {
      await expect(service.getProfile(adminUser)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it("deniega acceso con 403 Forbidden a un psicólogo con cuenta suspendida (RF-PSY-01/CA-02)", async () => {
      await expect(service.getProfile(suspendedPsychologist)).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it("rol quitado corta sesión ya existente: si el rol fue revocado en BD, deniega con 403 Forbidden aun si la sesión previa lo tenía (S1)", async () => {
      // La base de datos ya no contiene el rol PSYCHOLOGIST para este usuario
      mockPrisma.user.findUnique.mockResolvedValue({
        id: activePsychologist.id,
        email: activePsychologist.email,
        fullName: "Ex-Psicólogo",
        status: AccountStatus.ACTIVE,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        userRoles: [
          { role: { code: UserRole.STUDENT } }, // Rol cambiado a estudiante
        ],
      });

      await expect(service.getProfile(activePsychologist)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it("suspensión en BD corta sesión ya existente: si el usuario fue suspendido en BD, deniega con 403 Forbidden (S1)", async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: activePsychologist.id,
        email: activePsychologist.email,
        fullName: "Psicólogo Suspendido Recientemente",
        status: AccountStatus.SUSPENDED,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        userRoles: [
          { role: { code: UserRole.PSYCHOLOGIST } },
        ],
      });

      await expect(service.getProfile(activePsychologist)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it("deniega con 404 NotFound si el usuario no existe en la base de datos", async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getProfile(activePsychologist)).rejects.toThrow(
        NotFoundException,
      );
    });

    it("los mensajes de error no revelan información sensible (RF-PSY-07/CA-02)", async () => {
      try {
        await service.getProfile(studentUser);
      } catch (err: any) {
        expect(err.message).not.toContain("password");
        expect(err.message).not.toContain("hash");
        expect(err.message).not.toContain("token");
      }
    });
  });

  describe("consultPass (CM-PSY-003 / S2 / RNF-REL-07)", () => {
    const rawToken = "sample-opaque-token-32bytes-entropy-12345678";
    const tokenHash = hashQrToken(rawToken);
    const passId = "pass-1111-2222-3333-444444444444";
    const studentId = "stud-5555-5555-5555-555555555555";
    const psychologistA = "prof-1111-1111-1111-111111111111";
    const psychologistB = "prof-8888-8888-8888-888888888888";
    const issuedAt = new Date("2026-11-01T10:00:00.000Z");
    const expiresAt = new Date("2026-11-08T10:00:00.000Z");
    const consultNow = new Date("2026-11-03T15:00:00.000Z");

    const sampleProjection = {
      orientationLevel: "Acompañamiento Orientativo Sugerido",
      selectedTopics: ["ansiedad-academica"],
      concerns: "Dificultad en exámenes",
      questions: "¿Cómo es la terapia?",
    };

    const activePassRecord = {
      id: passId,
      userId: studentId,
      status: QrPassStatus.ACTIVE,
      tokenHash,
      ciphertext: "encrypted-ciphertext",
      keyId: "k-2026",
      nonce: "nonce-12",
      tag: "tag-16",
      boundProfessionalId: null,
      consultedAt: null,
      attendedAt: null,
      revokedAt: null,
      issuedAt,
      expiresAt,
      preview: {
        id: "preview-123",
        selectedFields: [
          QrShareableField.ORIENTATION_LEVEL,
          QrShareableField.SELECTED_TOPICS,
          QrShareableField.CONCERNS,
          QrShareableField.QUESTIONS,
        ],
        projection: sampleProjection,
        projectionHash: computeProjectionHash(sampleProjection),
      },
    };

    it("primer acceso vincula atómicamente al primer psicólogo y devuelve la proyección autorizada (S2)", async () => {
      mockPrisma.qrPass.findUnique
        .mockResolvedValueOnce(activePassRecord) // Búsqueda inicial
        .mockResolvedValueOnce({
          ...activePassRecord,
          boundProfessionalId: psychologistA,
          status: QrPassStatus.CONSULTED,
          consultedAt: consultNow,
        }); // Retorno tras transacción

      mockPrisma.qrPass.updateMany.mockResolvedValue({ count: 1 });

      const response = await service.consultPass(
        psychologistA,
        { token: rawToken },
        consultNow,
      );

      expect(mockPrisma.qrPass.findUnique).toHaveBeenCalledWith({
        where: { tokenHash },
        include: { preview: true },
      });

      expect(mockPrisma.qrPass.updateMany).toHaveBeenCalledWith({
        where: {
          id: passId,
          boundProfessionalId: null,
          status: QrPassStatus.ACTIVE,
        },
        data: {
          boundProfessionalId: psychologistA,
          status: QrPassStatus.CONSULTED,
          consultedAt: consultNow,
        },
      });

      expect(response.passId).toBe(passId);
      expect(response.status).toBe(QrPassStatus.CONSULTED);
      expect(response.consultedAt).toEqual(consultNow);
      expect(response.projection).toEqual(sampleProjection);
      expect(response.sharedFields).toEqual(activePassRecord.preview.selectedFields);
      expect(response.warningNotice).toBe(PROFESSIONAL_QR_CONSULT_WARNING_NOTICE);

      // S2: Cero secretos criptográficos ni datos crudos en la respuesta
      expect(() =>
        assertConsultResponseHasNoSecrets(response as unknown as Record<string, unknown>),
      ).not.toThrow();

      // Auditoría
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: AuditAction.QR_PASS_CONSULTED,
          entityType: "QrPass",
          entityId: passId,
          actorId: psychologistA,
          actorRole: UserRole.PSYCHOLOGIST,
          outcome: AuditOutcome.SUCCESS,
        }),
      );
    });

    it("mismo reabre: permite al psicólogo vinculado reabrir el pase sin mutar base de datos (S2)", async () => {
      const originalConsultedAt = new Date("2026-11-02T09:00:00.000Z");
      const alreadyBoundPass = {
        ...activePassRecord,
        status: QrPassStatus.CONSULTED,
        boundProfessionalId: psychologistA,
        consultedAt: originalConsultedAt,
      };

      mockPrisma.qrPass.findUnique.mockResolvedValue(alreadyBoundPass);

      const laterReopenTime = new Date("2026-11-04T12:00:00.000Z");
      const response = await service.consultPass(
        psychologistA,
        { token: rawToken },
        laterReopenTime,
      );

      // No debe ejecutar updateMany en base de datos
      expect(mockPrisma.qrPass.updateMany).not.toHaveBeenCalled();

      expect(response.passId).toBe(passId);
      expect(response.status).toBe(QrPassStatus.CONSULTED);
      expect(response.consultedAt).toEqual(originalConsultedAt);
      expect(response.projection).toEqual(sampleProjection);
    });

    it("distinto 403: deniega con 403 Forbidden a un segundo psicólogo que intenta consultar un pase vinculado a otro profesional (RNF-REL-07 / S2)", async () => {
      const alreadyBoundPass = {
        ...activePassRecord,
        status: QrPassStatus.CONSULTED,
        boundProfessionalId: psychologistA,
        consultedAt: new Date("2026-11-02T09:00:00.000Z"),
      };

      mockPrisma.qrPass.findUnique.mockResolvedValue(alreadyBoundPass);

      await expect(
        service.consultPass(psychologistB, { token: rawToken }, consultNow),
      ).rejects.toThrow(ForbiddenException);

      expect(mockPrisma.qrPass.updateMany).not.toHaveBeenCalled();
    });

    it("concurrencia atómica: si dos psicólogos compiten, el segundo que pierde la carrera de updateMany recibe 403 Forbidden (RNF-REL-07 / S2)", async () => {
      mockPrisma.qrPass.findUnique
        .mockResolvedValueOnce(activePassRecord) // Ambos leen ACTIVE inicialmente
        .mockResolvedValueOnce({
          ...activePassRecord,
          boundProfessionalId: psychologistA, // Psicólogo A ganó la carrera en DB
          status: QrPassStatus.CONSULTED,
        });

      // El segundo psicólogo (psychologistB) actualiza 0 registros porque boundProfessionalId ya no es null
      mockPrisma.qrPass.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.consultPass(psychologistB, { token: rawToken }, consultNow),
      ).rejects.toThrow(ForbiddenException);
    });

    it("revocado 410: deniega con 410 Gone si el pase fue revocado previamente (S2)", async () => {
      const revokedPass = {
        ...activePassRecord,
        status: QrPassStatus.REVOKED,
        revokedAt: new Date("2026-11-02T08:00:00.000Z"),
      };

      mockPrisma.qrPass.findUnique.mockResolvedValue(revokedPass);

      await expect(
        service.consultPass(psychologistA, { token: rawToken }, consultNow),
      ).rejects.toThrow(GoneException);
    });

    it("expirado 410: deniega con 410 Gone si el pase ha caducado por reloj (S2)", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue(activePassRecord);
      const expiredNow = new Date("2026-11-08T10:00:00.000Z");

      await expect(
        service.consultPass(psychologistA, { token: rawToken }, expiredNow),
      ).rejects.toThrow(GoneException);
    });

    it("token desconocido 404: deniega con 404 NotFound si el pase no existe", async () => {
      mockPrisma.qrPass.findUnique.mockResolvedValue(null);

      await expect(
        service.consultPass(
          psychologistA,
          { token: "non-existent-opaque-token" },
          consultNow,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });
});

