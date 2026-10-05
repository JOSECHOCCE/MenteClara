import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  Controller,
  Get,
  Param,
  UseGuards,
  INestApplication,
} from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import request from "supertest";
import {
  UserRole,
  AccountStatus,
  type AuthenticatedUser,
} from "@campusmente/contracts";
import {
  Public,
  Roles,
  CheckOwnership,
  ClinicalResource,
  RolesGuard,
  OwnershipGuard,
  ClinicalPrivacyGuard,
} from "../src/common/security/index.js";

// Mock middleware para inyectar diferentes usuarios en las pruebas
let mockUser: AuthenticatedUser | undefined;

@Controller("test-sec")
@UseGuards(RolesGuard, OwnershipGuard, ClinicalPrivacyGuard)
class TestSecurityController {
  @Get("public")
  @Public()
  getPublic() {
    return { status: "public_ok" };
  }

  @Get("protected")
  getProtected() {
    return { status: "protected_ok" };
  }

  @Get("student-route")
  @Roles(UserRole.STUDENT)
  getStudentRoute() {
    return { status: "student_ok" };
  }

  @Get("psychologist-route")
  @Roles(UserRole.PSYCHOLOGIST)
  getPsychologistRoute() {
    return { status: "psychologist_ok" };
  }

  @Get("admin-route")
  @Roles(UserRole.ADMIN)
  getAdminRoute() {
    return { status: "admin_ok" };
  }

  @Get("drafts/:studentId")
  @Roles(UserRole.STUDENT, UserRole.ADMIN)
  @ClinicalResource()
  @CheckOwnership({ paramKey: "studentId", hideExistence: true })
  getDraft(@Param("studentId") studentId: string) {
    return { status: "draft_ok", studentId };
  }
}

describe("Seguridad y Ownership API Integration (CM-SEC-001 / RNF-SEC-03, 04)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [TestSecurityController],
      providers: [RolesGuard, OwnershipGuard, ClinicalPrivacyGuard],
    }).compile();

    app = moduleRef.createNestApplication();

    // Inyectar usuario mock simulando autenticación de sesión
    app.use((req: any, _res: any, next: any) => {
      req.user = mockUser;
      next();
    });

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("permite el acceso a rutas públicas sin usuario autenticado (@Public)", async () => {
    mockUser = undefined;
    const res = await request(app.getHttpServer()).get("/test-sec/public");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("public_ok");
  });

  it("deniega por defecto rutas protegidas sin usuario autenticado (401 Unauthorized)", async () => {
    mockUser = undefined;
    const res = await request(app.getHttpServer()).get("/test-sec/protected");
    expect(res.status).toBe(401);
  });

  it("permite a un estudiante activo acceder a rutas para su rol", async () => {
    mockUser = {
      id: "std-1",
      email: "estudiante@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.ACTIVE,
    };
    const res = await request(app.getHttpServer()).get(
      "/test-sec/student-route",
    );
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("student_ok");
  });

  it("deniega acceso al estudiante en rutas de psicólogo o administrador (403 Forbidden)", async () => {
    mockUser = {
      id: "std-1",
      email: "estudiante@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.ACTIVE,
    };
    const resPsico = await request(app.getHttpServer()).get(
      "/test-sec/psychologist-route",
    );
    expect(resPsico.status).toBe(403);

    const resAdmin = await request(app.getHttpServer()).get(
      "/test-sec/admin-route",
    );
    expect(resAdmin.status).toBe(403);
  });

  it("bloquea cualquier petición protegida si el usuario tiene estado SUSPENDED (403 Forbidden)", async () => {
    mockUser = {
      id: "std-suspended",
      email: "suspendido@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.SUSPENDED,
    };
    const res = await request(app.getHttpServer()).get(
      "/test-sec/student-route",
    );
    expect(res.status).toBe(403);
  });

  it("permite a StudentA acceder a su propio borrador de evaluación clínica (Ownership legítimo)", async () => {
    mockUser = {
      id: "std-a",
      email: "studentA@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.ACTIVE,
    };
    const res = await request(app.getHttpServer()).get(
      "/test-sec/drafts/std-a",
    );
    expect(res.status).toBe(200);
    expect(res.body.studentId).toBe("std-a");
  });

  it("bloquea intento de IDOR devolviendo 404 cuando StudentA intenta leer borrador de StudentB (RNF-SEC-04)", async () => {
    mockUser = {
      id: "std-a",
      email: "studentA@unsch.edu.pe",
      roles: [UserRole.STUDENT],
      status: AccountStatus.ACTIVE,
    };
    // StudentA intenta leer recurso de std-b
    const res = await request(app.getHttpServer()).get(
      "/test-sec/drafts/std-b",
    );
    expect(res.status).toBe(404);
  });

  it("prohíbe terminantemente al ADMIN acceder a evaluaciones clínicas individuales de estudiantes (RNF-SEC-03/CA-02)", async () => {
    mockUser = {
      id: "admin-user",
      email: "admin@unsch.edu.pe",
      roles: [UserRole.ADMIN],
      status: AccountStatus.ACTIVE,
    };
    const res = await request(app.getHttpServer()).get(
      "/test-sec/drafts/std-a",
    );
    expect(res.status).toBe(403);
  });
});
