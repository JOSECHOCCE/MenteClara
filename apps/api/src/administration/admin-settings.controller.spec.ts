import { describe, expect, it, vi, beforeEach } from "vitest";
import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AdminSettingsController } from "./admin-settings.controller.js";
import { CsrfGuard } from "../common/security/guards/csrf.guard.js";
import {
  UserRole,
  type AuthenticatedUser,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
} from "@campusmente/contracts";

describe("AdminSettingsController — Controlador de configuraciones y CSRF (CM-ADM-008 / S8)", () => {
  let settingsServiceMock: any;
  let controller: AdminSettingsController;
  let csrfGuard: CsrfGuard;
  let reflectorMock: Reflector;

  const adminUser: AuthenticatedUser = {
    id: "admin-uuid-1",
    email: "admin@universidad.edu.pe",
    fullName: "Administrador Central",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
  };

  beforeEach(() => {
    settingsServiceMock = {
      getSetting: vi.fn(async (key: string) => ({
        key,
        value: { ttlMinutes: 10080 },
        revision: 1,
        scope: "SYSTEM",
        updatedAt: "2026-11-04T12:00:00.000Z",
        updatedBy: null,
      })),
      updateSetting: vi.fn(async (key: string, body: any, context: any) => ({
        key,
        value: body.value,
        revision: body.expectedRevision + 1,
        scope: "SYSTEM",
        updatedAt: "2026-11-04T12:05:00.000Z",
        updatedBy: context.user.id,
      })),
    };

    controller = new AdminSettingsController(settingsServiceMock);

    reflectorMock = {
      getAllAndOverride: vi.fn(() => false),
    } as unknown as Reflector;

    csrfGuard = new CsrfGuard(reflectorMock);
  });

  describe("Delegación de endpoints", () => {
    it("GET :key debe delegar la lectura al servicio", async () => {
      const result = await controller.getSetting("qr.ttl_minutes");

      expect(settingsServiceMock.getSetting).toHaveBeenCalledWith(
        "qr.ttl_minutes",
      );
      expect(result.key).toBe("qr.ttl_minutes");
      expect(result.revision).toBe(1);
    });

    it("PUT :key debe delegar la actualización al servicio con el usuario autenticado", async () => {
      const body = {
        expectedRevision: 1,
        value: { ttlMinutes: 10080 },
      };

      const result = await controller.updateSetting(
        "qr.ttl_minutes",
        body,
        adminUser,
      );

      expect(settingsServiceMock.updateSetting).toHaveBeenCalledWith(
        "qr.ttl_minutes",
        body,
        { user: adminUser },
      );
      expect(result.revision).toBe(2);
      expect(result.updatedBy).toBe("admin-uuid-1");
    });
  });

  describe("Regla S8: 'PUT sin CSRF falla'", () => {
    const validToken = "c".repeat(64);

    function createMockContext(
      method: string,
      headers: Record<string, any>,
      cookies: Record<string, any>,
    ): ExecutionContext {
      return {
        switchToHttp: () => ({
          getRequest: () => ({
            method,
            headers: {
              origin: "http://localhost:3000",
              ...headers,
            },
            cookies,
          }),
        }),
        getHandler: () => ({}),
        getClass: () => AdminSettingsController,
      } as unknown as ExecutionContext;
    }

    it("rechaza peticiones PUT sin cookie CSRF (S8: PUT sin CSRF falla)", () => {
      const context = createMockContext(
        "PUT",
        { [CSRF_HEADER_NAME]: validToken },
        {}, // Sin cookie
      );

      expect(() => csrfGuard.canActivate(context)).toThrow(ForbiddenException);
      expect(() => csrfGuard.canActivate(context)).toThrow(
        /MISSING_CSRF_COOKIE/i,
      );
    });

    it("rechaza peticiones PUT sin cabecera x-csrf-token (S8: PUT sin CSRF falla)", () => {
      const context = createMockContext(
        "PUT",
        {}, // Sin cabecera
        { [COOKIE_NAMES.CSRF]: validToken },
      );

      expect(() => csrfGuard.canActivate(context)).toThrow(ForbiddenException);
      expect(() => csrfGuard.canActivate(context)).toThrow(
        /MISSING_CSRF_HEADER/i,
      );
    });

    it("rechaza peticiones PUT con tokens CSRF discrepantes (S8)", () => {
      const context = createMockContext(
        "PUT",
        {
          [CSRF_HEADER_NAME]:
            "token-falso-atacante-12345678901234567890123456789012",
        },
        { [COOKIE_NAMES.CSRF]: validToken },
      );

      expect(() => csrfGuard.canActivate(context)).toThrow(ForbiddenException);
      expect(() => csrfGuard.canActivate(context)).toThrow(
        /CSRF_TOKEN_MISMATCH/i,
      );
    });

    it("permite peticiones PUT cuando tanto la cookie como la cabecera CSRF coinciden válidamente", () => {
      const context = createMockContext(
        "PUT",
        { [CSRF_HEADER_NAME]: validToken },
        { [COOKIE_NAMES.CSRF]: validToken },
      );

      const canActivate = csrfGuard.canActivate(context);
      expect(canActivate).toBe(true);
    });
  });
});
