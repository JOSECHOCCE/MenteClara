import { describe, it, expect } from "vitest";
import {
  UserRole,
  AccountStatus,
  QrPassStatus,
  QrShareableField,
  type AuthenticatedUser,
} from "./index";
import {
  assertProfessionalAuthorized,
  assertProfessionalNotSuspended,
  assertCanConsultQrPass,
  assertConsultResponseHasNoSecrets,
  assertAdminAuthorizedForAudit,
  assertAuditLogHasNoSensitiveData,
  PROFESSIONAL_QR_CONSULT_WARNING_NOTICE,
  type ProfessionalProfileDto,
  type ProfessionalQrPassConsultResponseDto,
  type MinimizedQrPassAuditDto,
} from "./professional";

describe("Professional Authorization & Domain Contracts (CM-PSY-001 / S1)", () => {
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

  const adminOnlyUser: AuthenticatedUser = {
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

  describe("assertProfessionalAuthorized (RF-PSY-01 / RF-PSY-07 / S1)", () => {
    it("permite el acceso a un usuario con rol PSYCHOLOGIST activo (HU-PSY-01/CA-01)", () => {
      expect(() => assertProfessionalAuthorized(activePsychologist)).not.toThrow();
    });

    it("deniega acceso con UNAUTHORIZED_ROLE a un usuario con rol STUDENT (RF-PSY-01/CA-01, HU-PSY-01/CA-02)", () => {
      expect(() => assertProfessionalAuthorized(studentUser)).toThrow(
        /UNAUTHORIZED_ROLE: Se requiere rol de Psicólogo autorizado/,
      );
    });

    it("deniega acceso con UNAUTHORIZED_ROLE a un administrador que no posee rol de psicólogo (S1)", () => {
      expect(() => assertProfessionalAuthorized(adminOnlyUser)).toThrow(
        /UNAUTHORIZED_ROLE: Se requiere rol de Psicólogo autorizado/,
      );
    });

    it("deniega acceso con ACCOUNT_SUSPENDED si el psicólogo está suspendido (RF-PSY-01/CA-02)", () => {
      expect(() => assertProfessionalAuthorized(suspendedPsychologist)).toThrow(
        /ACCOUNT_SUSPENDED: Cuenta profesional suspendida/,
      );
    });

    it("deniega acceso con ACCOUNT_INACTIVE si la cuenta está desactivada", () => {
      const deactivated: AuthenticatedUser = {
        ...activePsychologist,
        status: AccountStatus.DEACTIVATED,
      };
      expect(() => assertProfessionalAuthorized(deactivated)).toThrow(
        /ACCOUNT_INACTIVE/,
      );
    });

    it("deniega acceso si la cuenta está pendiente de verificación", () => {
      const pending: AuthenticatedUser = {
        ...activePsychologist,
        status: AccountStatus.PENDING_VERIFICATION,
      };
      expect(() => assertProfessionalAuthorized(pending)).toThrow(
        /ACCOUNT_INACTIVE/,
      );
    });

    it("deniega acceso si el usuario es nulo o indefinido", () => {
      expect(() => assertProfessionalAuthorized(null as any)).toThrow(
        /AUTHENTICATION_REQUIRED/,
      );
      expect(() => assertProfessionalAuthorized(undefined as any)).toThrow(
        /AUTHENTICATION_REQUIRED/,
      );
    });

    it("permite a un usuario con roles múltiples si incluye PSYCHOLOGIST y está activo", () => {
      const multiRoleUser: AuthenticatedUser = {
        id: "multi-5555",
        email: "multi@unsch.edu.pe",
        role: UserRole.PSYCHOLOGIST,
        roles: [UserRole.PSYCHOLOGIST, UserRole.CLINICAL_REVIEWER],
        status: AccountStatus.ACTIVE,
      };
      expect(() => assertProfessionalAuthorized(multiRoleUser)).not.toThrow();
    });
  });

  describe("assertProfessionalNotSuspended (RF-PSY-01/CA-02)", () => {
    it("permite estado ACTIVE", () => {
      expect(() => assertProfessionalNotSuspended(AccountStatus.ACTIVE)).not.toThrow();
    });

    it("rechaza estado SUSPENDED", () => {
      expect(() => assertProfessionalNotSuspended(AccountStatus.SUSPENDED)).toThrow(
        /ACCOUNT_SUSPENDED/,
      );
    });
  });

  describe("assertCanConsultQrPass & Binding Rules (CM-PSY-003 / S2)", () => {
    const expiresAt = new Date("2026-11-10T17:00:00.000Z");
    const now = new Date("2026-11-04T10:00:00.000Z");
    const psychologistA = "prof-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    const psychologistB = "prof-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

    it("permite primer acceso y vinculación de un pase ACTIVE sin profesional vinculado (S2)", () => {
      const activeUnboundPass = {
        status: QrPassStatus.ACTIVE,
        expiresAt,
        boundProfessionalId: null,
      };

      expect(() =>
        assertCanConsultQrPass(activeUnboundPass, psychologistA, now),
      ).not.toThrow();
    });

    it("mismo reabre: permite que el psicólogo vinculado consulte y reabra el pase mientras siga vigente (S2)", () => {
      const boundToPsychologistA = {
        status: QrPassStatus.CONSULTED,
        expiresAt,
        boundProfessionalId: psychologistA,
      };

      expect(() =>
        assertCanConsultQrPass(boundToPsychologistA, psychologistA, now),
      ).not.toThrow();
    });

    it("distinto 403: deniega acceso si un segundo psicólogo intenta consultar un pase ya vinculado a otro profesional (RNF-REL-07 / S2)", () => {
      const boundToPsychologistA = {
        status: QrPassStatus.CONSULTED,
        expiresAt,
        boundProfessionalId: psychologistA,
      };

      expect(() =>
        assertCanConsultQrPass(boundToPsychologistA, psychologistB, now),
      ).toThrow(/BOUND_TO_ANOTHER_PROFESSIONAL/);
    });

    it("revocado 410: deniega con QR_PASS_REVOKED si el pase fue revocado (S2)", () => {
      const revokedPass = {
        status: QrPassStatus.REVOKED,
        expiresAt,
        boundProfessionalId: psychologistA,
        revokedAt: new Date("2026-11-04T09:00:00.000Z"),
      };

      expect(() =>
        assertCanConsultQrPass(revokedPass, psychologistA, now),
      ).toThrow(/QR_PASS_REVOKED/);
    });

    it("expirado 410: deniega con QR_PASS_EXPIRED si now es igual o mayor a expiresAt (S2)", () => {
      const expiredNow = new Date("2026-11-10T17:00:00.000Z");
      const activePass = {
        status: QrPassStatus.ACTIVE,
        expiresAt,
        boundProfessionalId: null,
      };

      expect(() =>
        assertCanConsultQrPass(activePass, psychologistA, expiredNow),
      ).toThrow(/QR_PASS_EXPIRED/);
    });
  });

  describe("assertConsultResponseHasNoSecrets & Minimización (CM-PSY-003 / S2 / RF-PSY-04)", () => {
    it("permite un DTO de respuesta legítimo con proyección orientativa y aviso de no diagnóstico", () => {
      const validResponse: ProfessionalQrPassConsultResponseDto = {
        passId: "pass-123",
        status: QrPassStatus.CONSULTED,
        consultedAt: new Date(),
        attendedAt: null,
        projection: {
          orientationLevel: "Acompañamiento Orientativo Sugerido",
          selectedTopics: ["ansiedad-academica"],
          concerns: "Dificultad en exámenes",
        },
        sharedFields: [QrShareableField.ORIENTATION_LEVEL, QrShareableField.CONCERNS],
        warningNotice: PROFESSIONAL_QR_CONSULT_WARNING_NOTICE,
      };

      expect(() =>
        assertConsultResponseHasNoSecrets(validResponse as unknown as Record<string, unknown>),
      ).not.toThrow();
    });

    it("rechaza si el DTO contiene campos de secretos criptográficos (token, tokenHash, ciphertext, keyId, nonce, tag)", () => {
      const contaminated = {
        passId: "pass-123",
        status: QrPassStatus.CONSULTED,
        token: "secret-opaque-token",
        projection: {},
      };

      expect(() => assertConsultResponseHasNoSecrets(contaminated)).toThrow(
        /PASS_SECRET_CONTAMINATION/,
      );
    });

    it("rechaza si la proyección contiene respuestas crudas o diagnósticos clínicos (RNF-SEC-03, RF-PSY-04)", () => {
      const contaminatedProjection = {
        passId: "pass-123",
        status: QrPassStatus.CONSULTED,
        projection: {
          phq9_total: 15,
        },
      };

      expect(() => assertConsultResponseHasNoSecrets(contaminatedProjection)).toThrow(
        /RAW_CLINICAL_SCORES_FORBIDDEN/,
      );
    });

    it("PROFESSIONAL_QR_CONSULT_WARNING_NOTICE contiene la advertencia legal de la Ley N° 30947", () => {
      expect(PROFESSIONAL_QR_CONSULT_WARNING_NOTICE).toContain("Ley N° 30947");
      expect(PROFESSIONAL_QR_CONSULT_WARNING_NOTICE).toContain("No constituye diagnóstico");
    });
  });

  describe("assertAdminAuthorizedForAudit (CM-PSY-004 / S3 / RF-PSY-05/CA-02)", () => {
    it("permite a un usuario con rol ADMIN activo consultar registros de auditoría", () => {
      expect(() => assertAdminAuthorizedForAudit(adminOnlyUser)).not.toThrow();
    });

    it("deniega acceso si el usuario es null o indefinido (AUTHENTICATION_REQUIRED)", () => {
      expect(() => assertAdminAuthorizedForAudit(null)).toThrow(
        /AUTHENTICATION_REQUIRED/,
      );
      expect(() => assertAdminAuthorizedForAudit(undefined)).toThrow(
        /AUTHENTICATION_REQUIRED/,
      );
    });

    it("deniega acceso si la cuenta administradora está inactiva o suspendida (ACCOUNT_INACTIVE)", () => {
      const inactiveAdmin: AuthenticatedUser = {
        id: "admin-inact",
        email: "admin@unsch.edu.pe",
        role: UserRole.ADMIN,
        roles: [UserRole.ADMIN],
        status: AccountStatus.SUSPENDED,
      };

      expect(() => assertAdminAuthorizedForAudit(inactiveAdmin)).toThrow(
        /ACCOUNT_INACTIVE/,
      );
    });

    it("deniega acceso a estudiantes con UNAUTHORIZED_ROLE (RF-PSY-05/CA-02)", () => {
      expect(() => assertAdminAuthorizedForAudit(studentUser)).toThrow(
        /UNAUTHORIZED_ROLE/,
      );
    });

    it("deniega acceso a psicólogos que no tengan rol ADMIN con UNAUTHORIZED_ROLE (RF-PSY-05/CA-02)", () => {
      expect(() => assertAdminAuthorizedForAudit(activePsychologist)).toThrow(
        /UNAUTHORIZED_ROLE/,
      );
    });
  });

  describe("assertAuditLogHasNoSensitiveData (CM-PSY-004 / S3 / RNF-AUD-03, HU-PSY-03)", () => {
    it("permite un log de auditoría minimizado conforme con metadata de solo categoría técnica", () => {
      const validAuditEntry: MinimizedQrPassAuditDto = {
        id: "evt-1234-5678",
        action: "QR_PASS_CONSULTED",
        entityType: "QrPass",
        entityId: "pass-uuid-1111",
        actorId: "prof-uuid-2222",
        actorRole: "PSYCHOLOGIST",
        outcome: "SUCCESS",
        category: "SUCCESS",
        createdAt: new Date(),
      };

      expect(() =>
        assertAuditLogHasNoSensitiveData(
          validAuditEntry as unknown as Record<string, unknown>,
        ),
      ).not.toThrow();
    });

    it("permite un log de intento fallido sin FK inventada (entityId: null)", () => {
      const validFailedEntry: MinimizedQrPassAuditDto = {
        id: "evt-5555-6666",
        action: "QR_PASS_CONSULT_FAILED",
        entityType: "QrPass",
        entityId: null, // Sin FK inventada
        actorId: "prof-uuid-2222",
        actorRole: "PSYCHOLOGIST",
        outcome: "FAILED",
        category: "NOT_FOUND",
        createdAt: new Date(),
      };

      expect(() =>
        assertAuditLogHasNoSensitiveData(
          validFailedEntry as unknown as Record<string, unknown>,
        ),
      ).not.toThrow();
    });

    it("rechaza si el log contiene la clave 'token' o 'tokenHash'", () => {
      const contaminatedToken = {
        id: "evt-bad",
        action: "QR_PASS_CONSULT_FAILED",
        token: "secret-token-value",
      };

      expect(() => assertAuditLogHasNoSensitiveData(contaminatedToken)).toThrow(
        /AUDIT_SENSITIVE_DATA_LEAK/,
      );

      const contaminatedHash = {
        id: "evt-bad",
        action: "QR_PASS_CONSULT_FAILED",
        metadata: { tokenHash: "abc123sha256" },
      };

      expect(() => assertAuditLogHasNoSensitiveData(contaminatedHash)).toThrow(
        /AUDIT_SENSITIVE_DATA_LEAK/,
      );
    });

    it("rechaza si el log contiene secretos criptográficos (ciphertext, keyId, nonce, tag)", () => {
      const contaminatedCrypto = {
        id: "evt-crypto",
        action: "QR_PASS_CONSULTED",
        metadata: { ciphertext: "encrypted-stuff" },
      };

      expect(() => assertAuditLogHasNoSensitiveData(contaminatedCrypto)).toThrow(
        /AUDIT_SENSITIVE_DATA_LEAK/,
      );
    });

    it("rechaza si el log contiene proyecciones o datos clínicos (answers, questions, concerns, projection)", () => {
      const contaminatedClinical = {
        id: "evt-clinical",
        action: "QR_PASS_CONSULTED",
        metadata: { answers: [1, 2, 3] },
      };

      expect(() => assertAuditLogHasNoSensitiveData(contaminatedClinical)).toThrow(
        /AUDIT_SENSITIVE_DATA_LEAK/,
      );

      const contaminatedProjection = {
        id: "evt-clinical-2",
        action: "QR_PASS_CONSULTED",
        metadata: { projection: { concerns: "ansiedad" } },
      };

      expect(() =>
        assertAuditLogHasNoSensitiveData(contaminatedProjection),
      ).toThrow(/AUDIT_SENSITIVE_DATA_LEAK/);
    });
  });
});
