import { describe, it, expect, vi } from "vitest";
import { Reflector } from "@nestjs/core";
import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
} from "@campusmente/contracts";
import { OwnershipGuard } from "./ownership.guard.js";
import {
  CHECK_OWNERSHIP_KEY,
  type OwnershipOptions,
} from "../decorators/check-ownership.decorator.js";

function createMockOwnershipContext(
  user?: AuthenticatedUser,
  params: Record<string, string> = {},
  options?: OwnershipOptions,
): { context: ExecutionContext; reflector: Reflector } {
  const reflector = new Reflector();
  vi.spyOn(reflector, "getAllAndOverride").mockImplementation((key: string) => {
    if (key === CHECK_OWNERSHIP_KEY) return options;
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

describe("OwnershipGuard (CM-SEC-001 / RNF-SEC-04 / Anti-IDOR)", () => {
  const studentA: AuthenticatedUser = {
    id: "student-a",
    email: "studentA@unsch.edu.pe",
    roles: [UserRole.STUDENT],
    status: AccountStatus.ACTIVE,
  };

  it("permite el acceso si el estudiante accede a su propio recurso", () => {
    const { context, reflector } = createMockOwnershipContext(
      studentA,
      { studentId: "student-a" },
      { paramKey: "studentId" },
    );
    const guard = new OwnershipGuard(reflector);

    expect(guard.canActivate(context)).toBe(true);
  });

  it("lanza NotFoundException cuando studentA intenta acceder a recurso de studentB con hideExistence=true (Anti-IDOR)", () => {
    const { context, reflector } = createMockOwnershipContext(
      studentA,
      { studentId: "student-b" },
      { paramKey: "studentId", hideExistence: true },
    );
    const guard = new OwnershipGuard(reflector);

    expect(() => guard.canActivate(context)).toThrowError(NotFoundException);
  });

  it("lanza ForbiddenException cuando studentA intenta acceder a recurso ajeno con hideExistence=false", () => {
    const { context, reflector } = createMockOwnershipContext(
      studentA,
      { studentId: "student-b" },
      { paramKey: "studentId", hideExistence: false },
    );
    const guard = new OwnershipGuard(reflector);

    expect(() => guard.canActivate(context)).toThrowError(ForbiddenException);
  });
});
