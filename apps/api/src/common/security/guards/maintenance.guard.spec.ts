import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { ExecutionContext, HttpStatus, HttpException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { MaintenanceGuard } from "./maintenance.guard.js";
import {
  ApiErrorCode,
  CANONICAL_MAINTENANCE_CLINICAL_NOTICE,
  UserRole,
} from "@campusmente/contracts";
import { IS_MAINTENANCE_EXEMPT_KEY } from "../decorators/maintenance-exempt.decorator.js";

describe("MaintenanceGuard (CM-QAL-008 / S8 / RNF-DISP-07)", () => {
  let guard: MaintenanceGuard;
  let reflector: Reflector;

  beforeEach(() => {
    delete process.env.MAINTENANCE_MODE;
    MaintenanceGuard.setMaintenanceMode(null);
    reflector = new Reflector();
    guard = new MaintenanceGuard(reflector);
  });

  afterEach(() => {
    delete process.env.MAINTENANCE_MODE;
    MaintenanceGuard.setMaintenanceMode(null);
  });

  function createMockContext(
    path: string,
    user?: { role: string },
    isExempt?: boolean,
  ): ExecutionContext {
    const handler = () => {};
    const targetClass = class {};

    if (isExempt) {
      reflector.getAllAndOverride = () => true as any;
    } else {
      reflector.getAllAndOverride = () => false as any;
    }

    return {
      switchToHttp: () => ({
        getRequest: () => ({
          path,
          url: path,
          user,
        }),
      }),
      getHandler: () => handler,
      getClass: () => targetClass,
    } as unknown as ExecutionContext;
  }

  it("permite el paso libre cuando el modo mantenimiento no está activo", () => {
    MaintenanceGuard.setMaintenanceMode(false);
    const context = createMockContext("/assessments/phq9");
    expect(guard.canActivate(context)).toBe(true);
  });

  it("bloquea con 503 MAINTENANCE_MODE y aviso clínico cuando el mantenimiento está activo", () => {
    MaintenanceGuard.setMaintenanceMode(true);
    const context = createMockContext("/assessments/phq9");

    try {
      guard.canActivate(context);
      expect.fail("Debió lanzar HttpException");
    } catch (err) {
      expect(err).toBeInstanceOf(HttpException);
      const httpErr = err as HttpException;
      expect(httpErr.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);

      const res: any = httpErr.getResponse();
      expect(res.code).toBe(ApiErrorCode.MAINTENANCE_MODE);
      expect(res.clinicalNotice).toBe(CANONICAL_MAINTENANCE_CLINICAL_NOTICE);
      expect(res.clinicalNotice).toContain(
        "NO ha sido cerrado, cancelado ni dado de alta",
      );
      expect(res.emergencyContacts.length).toBeGreaterThanOrEqual(4);
      expect(
        res.emergencyContacts.some((c: any) => c.phone.includes("113")),
      ).toBe(true);
    }
  });

  it("permite bypass para sondas vitales /health/live y /health/ready durante mantenimiento", () => {
    MaintenanceGuard.setMaintenanceMode(true);
    const liveContext = createMockContext("/health/live");
    expect(guard.canActivate(liveContext)).toBe(true);

    const readyContext = createMockContext("/health/ready");
    expect(guard.canActivate(readyContext)).toBe(true);
  });

  it("permite bypass para rutas decoradas con @MaintenanceExempt()", () => {
    MaintenanceGuard.setMaintenanceMode(true);
    const exemptContext = createMockContext("/custom-route", undefined, true);
    expect(guard.canActivate(exemptContext)).toBe(true);
  });

  it("permite a administradores acceder a /admin/settings para restaurar el servicio", () => {
    MaintenanceGuard.setMaintenanceMode(true);
    const adminContext = createMockContext("/admin/settings", {
      role: UserRole.ADMIN,
    });
    expect(guard.canActivate(adminContext)).toBe(true);
  });

  it("bloquea a estudiantes que intentan acceder a /admin/settings durante mantenimiento", () => {
    MaintenanceGuard.setMaintenanceMode(true);
    const studentContext = createMockContext("/admin/settings", {
      role: UserRole.STUDENT,
    });
    expect(() => guard.canActivate(studentContext)).toThrow(HttpException);
  });
});

