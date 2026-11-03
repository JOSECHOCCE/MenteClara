import { describe, it, expect } from "vitest";
import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
} from "./index";
import {
  assertProfessionalAuthorized,
  assertProfessionalNotSuspended,
  type ProfessionalProfileDto,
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
});
