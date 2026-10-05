import { describe, it, expect, vi } from "vitest";
import { Reflector } from "@nestjs/core";
import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from "@nestjs/common";
import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
} from "@campusmente/contracts";
import { RolesGuard } from "./roles.guard.js";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator.js";
import { ROLES_KEY } from "../decorators/roles.decorator.js";

function createMockExecutionContext(
  user?: AuthenticatedUser,
  metadata: { isPublic?: boolean; roles?: UserRole[] } = {},
): { context: ExecutionContext; reflector: Reflector } {
  const reflector = new Reflector();
  vi.spyOn(reflector, "getAllAndOverride").mockImplementation((key: string) => {
    if (key === IS_PUBLIC_KEY) return metadata.isPublic;
    if (key === ROLES_KEY) return metadata.roles;
    return undefined;
  });

  const context = {
    getHandler: vi.fn(),
    getClass: vi.fn(),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;

  return { context, reflector };
}

describe("RolesGuard (CM-SEC-001 / RNF-SEC-03)", () => {
  it("debe permitir acceso sin autenticación si el endpoint está marcado como @Public()", () => {
    const { context, reflector } = createMockExecutionContext(undefined, {
      isPublic: true,
    });
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(context)).toBe(true);
  });

  it("debe lanzar UnauthorizedException por denegación por defecto si no hay usuario en ruta protegida", () => {
    const { context, reflector } = createMockExecutionContext(undefined, {
      isPublic: false,
    });
    const guard = new RolesGuard(reflector);

    expect(() => guard.canActivate(context)).toThrowError(
      UnauthorizedException,
    );
  });

  it("debe lanzar ForbiddenException si el usuario tiene estado SUSPENDED", () => {
    const user: AuthenticatedUser = {
      id: "usr-1",
      email: "estudiante@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.SUSPENDED,
    };
    const { context, reflector } = createMockExecutionContext(user);
    const guard = new RolesGuard(reflector);

    expect(() => guard.canActivate(context)).toThrowError(ForbiddenException);
  });

  it("debe lanzar ForbiddenException si el usuario tiene estado DEACTIVATED", () => {
    const user: AuthenticatedUser = {
      id: "usr-1",
      email: "estudiante@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.DEACTIVATED,
    };
    const { context, reflector } = createMockExecutionContext(user);
    const guard = new RolesGuard(reflector);

    expect(() => guard.canActivate(context)).toThrowError(ForbiddenException);
  });

  it("debe permitir acceso si el usuario activo posee el rol requerido", () => {
    const user: AuthenticatedUser = {
      id: "usr-1",
      email: "estudiante@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.ACTIVE,
    };
    const { context, reflector } = createMockExecutionContext(user, {
      roles: [UserRole.STUDENT],
    });
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(context)).toBe(true);
  });

  it("debe lanzar ForbiddenException si el estudiante intenta acceder a ruta de psicólogo o admin", () => {
    const user: AuthenticatedUser = {
      id: "usr-1",
      email: "estudiante@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.ACTIVE,
    };
    const { context, reflector } = createMockExecutionContext(user, {
      roles: [UserRole.ADMIN, UserRole.PSYCHOLOGIST],
    });
    const guard = new RolesGuard(reflector);

    expect(() => guard.canActivate(context)).toThrowError(ForbiddenException);
  });
});
