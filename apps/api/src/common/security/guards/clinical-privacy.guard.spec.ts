import { describe, it, expect, vi } from "vitest";
import { Reflector } from "@nestjs/core";
import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
} from "@campusmente/contracts";
import { ClinicalPrivacyGuard } from "./clinical-privacy.guard.js";
import { CLINICAL_RESOURCE_KEY } from "../decorators/clinical-resource.decorator.js";
import {
  CHECK_OWNERSHIP_KEY,
  type OwnershipOptions,
} from "../decorators/check-ownership.decorator.js";

function createMockClinicalContext(
  user?: AuthenticatedUser,
  params: Record<string, string> = {},
  options?: { isClinical?: boolean; ownership?: OwnershipOptions },
): { context: ExecutionContext; reflector: Reflector } {
  const reflector = new Reflector();
  vi.spyOn(reflector, "getAllAndOverride").mockImplementation((key: string) => {
    if (key === CLINICAL_RESOURCE_KEY) return options?.isClinical;
    if (key === CHECK_OWNERSHIP_KEY) return options?.ownership;
    return undefined;
  });

  const context = {
    getHandler: vi.fn(),
    getClass: vi.fn(),
    switchToHttp: () => ({
      getRequest: () => ({ user, params }),
    }),
  } as unknown as ExecutionContext;

  return { context, reflector };
}

describe("ClinicalPrivacyGuard (CM-SEC-001 / RNF-SEC-03/CA-02)", () => {
  const adminUser: AuthenticatedUser = {
    id: "admin-1",
    email: "admin@unsch.edu.pe",
    roles: [UserRole.ADMIN],
    status: AccountStatus.ACTIVE,
  };

  const studentUser: AuthenticatedUser = {
    id: "student-1",
    email: "student@unsch.edu.pe",
    roles: [UserRole.STUDENT],
    status: AccountStatus.ACTIVE,
  };

  it("permite el acceso si la ruta no está marcada como recurso clínico", () => {
    const { context, reflector } = createMockClinicalContext(
      adminUser,
      {},
      {
        isClinical: false,
      },
    );
    const guard = new ClinicalPrivacyGuard(reflector);

    expect(guard.canActivate(context)).toBe(true);
  });

  it("prohíbe al ADMIN consultar evaluaciones individuales de estudiantes (RNF-SEC-03/CA-02)", () => {
    const { context, reflector } = createMockClinicalContext(
      adminUser,
      { studentId: "student-1" },
      { isClinical: true, ownership: { paramKey: "studentId" } },
    );
    const guard = new ClinicalPrivacyGuard(reflector);

    expect(() => guard.canActivate(context)).toThrowError(ForbiddenException);
  });

  it("permite a un estudiante acceder a sus propios datos clínicos", () => {
    const { context, reflector } = createMockClinicalContext(
      studentUser,
      { studentId: "student-1" },
      { isClinical: true, ownership: { paramKey: "studentId" } },
    );
    const guard = new ClinicalPrivacyGuard(reflector);

    expect(guard.canActivate(context)).toBe(true);
  });
});
