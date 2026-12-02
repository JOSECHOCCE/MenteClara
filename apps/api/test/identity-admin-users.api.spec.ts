import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import {
  UserRole,
  AccountStatus,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";
import { generateCsrfToken } from "../src/common/security/cookies/cookie-security.js";

describe("Gestión Administrativa de Roles y Estados HTTP (CM-IDN-005 / GET/PATCH /admin/users)", () => {
  let app: INestApplication;
  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryRoleAssignments = new Map<string, any>();
  const auditLog: any[] = [];

  const adminToken = "admin-session-raw-token-32bytes-12345";
  const studentToken = "student-session-raw-token-32bytes-6789";
  const validCsrfToken = generateCsrfToken();

  const adminId = "00000000-0000-4000-8000-000000000001";
  const studentId = "00000000-0000-4000-8000-000000000002";

  beforeAll(async () => {
    inMemoryUsers.clear();
    inMemorySessions.clear();
    inMemoryRoleAssignments.clear();
    auditLog.length = 0;

    const pwHash = await hashPassword("PasswordSegura2026!");

    const adminUser = {
      id: adminId,
      email: "admin.ti@unsch.edu.pe",
      fullName: "Administrador Central",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.ADMIN, name: "Administrador" } }],
    };

    const studentUser = {
      id: studentId,
      email: "estudiante.regular@unsch.edu.pe",
      fullName: "Estudiante Normal",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    };

    inMemoryUsers.set(adminId, adminUser);
    inMemoryUsers.set(studentId, studentUser);

    inMemoryRoleAssignments.set(adminId, {
      userId: adminId,
      role: { code: UserRole.ADMIN },
    });
    inMemoryRoleAssignments.set(studentId, {
      userId: studentId,
      role: { code: UserRole.STUDENT },
    });

    // Sesiones activas pre-generadas
    inMemorySessions.set(hashSessionToken(adminToken), {
      id: "sess-admin-1",
      userId: adminId,
      tokenHash: hashSessionToken(adminToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      isValid: true,
      user: adminUser,
    });

    inMemorySessions.set(hashSessionToken(studentToken), {
      id: "sess-student-1",
      userId: studentId,
      tokenHash: hashSessionToken(studentToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      isValid: true,
      user: studentUser,
    });

    const mockPrisma = {
      $connect: vi.fn().mockResolvedValue(undefined),
      $disconnect: vi.fn().mockResolvedValue(undefined),
      auditEvent: {
        create: vi.fn(async (args: any) => {
          auditLog.push(args.data);
          return { id: `audit-${auditLog.length}` };
        }),
      },
      role: {
        findUnique: vi.fn(async (args: { where: { code: string } }) => {
          return {
            id: `role-uuid-${args.where.code}`,
            code: args.where.code,
            name: args.where.code,
          };
        }),
      },
      user: {
        findMany: vi.fn(async () => {
          return Array.from(inMemoryUsers.values());
        }),
        findUnique: vi.fn(
          async (params: { where: { id?: string; email?: string } }) => {
            if (params.where.id) {
              return inMemoryUsers.get(params.where.id) || null;
            }
            if (params.where.email) {
              for (const u of inMemoryUsers.values()) {
                if (u.email === params.where.email) return u;
              }
            }
            return null;
          },
        ),
        update: vi.fn(async (params: { where: { id: string }; data: any }) => {
          const u = inMemoryUsers.get(params.where.id);
          if (u) {
            Object.assign(u, params.data);
            if (params.data.status) u.status = params.data.status;
            return u;
          }
          return null;
        }),
      },
      userRoleAssignment: {
        count: vi.fn(async (params: any) => {
          let count = 0;
          for (const u of inMemoryUsers.values()) {
            if (u.status === AccountStatus.ACTIVE) {
              const isAdmin = u.userRoles.some(
                (ur: any) => ur.role.code === UserRole.ADMIN,
              );
              if (isAdmin) {
                if (
                  params?.where?.user?.id?.not &&
                  u.id === params.where.user.id.not
                ) {
                  continue;
                }
                count++;
              }
            }
          }
          return count;
        }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        create: vi.fn(async (params: any) => {
          const u = inMemoryUsers.get(params.data.userId);
          if (u) {
            u.userRoles = [
              { role: { code: params.data.roleId.replace("role-uuid-", "") } },
            ];
          }
          return { id: "ura-new" };
        }),
      },
      session: {
        findUnique: vi.fn(async (params: { where: { tokenHash: string } }) => {
          return inMemorySessions.get(params.where.tokenHash) || null;
        }),
        updateMany: vi.fn(
          async (params: {
            where: { userId?: string; tokenHash?: string };
            data: any;
          }) => {
            let modified = 0;
            for (const s of inMemorySessions.values()) {
              if (params.where.userId && s.userId === params.where.userId) {
                Object.assign(s, params.data);
                modified++;
              }
              if (
                params.where.tokenHash &&
                s.tokenHash === params.where.tokenHash
              ) {
                Object.assign(s, params.data);
                modified++;
              }
            }
            return { count: modified };
          },
        ),
      },
      $transaction: vi.fn(async (cb: any) => cb(mockPrisma)),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.use(express.json());
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it("1. Rechaza peticiones anónimas a /admin/users con HTTP 401 UNAUTHENTICATED", async () => {
    const res = await request(app.getHttpServer()).get("/admin/users");
    expect(res.status).toBe(401);
  });

  it("2. Rechaza peticiones de estudiantes a /admin/users con HTTP 403 FORBIDDEN (RF-AUTH-05/CA-01)", async () => {
    const res = await request(app.getHttpServer())
      .get("/admin/users")
      .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentToken}`);

    expect(res.status).toBe(403);
    const msg = res.body.error?.message || res.body.message;
    expect(msg).toContain("autorizados");
  });

  it("3. Permite a ADMIN listar usuarios sin revelar contraseñas ni datos clínicos (RF-ADMIN-01/CA-01, RNF-SEC-01)", async () => {
    const res = await request(app.getHttpServer())
      .get("/admin/users")
      .set("Cookie", `${COOKIE_NAMES.SESSION}=${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.users)).toBe(true);
    expect(res.body.users.length).toBeGreaterThanOrEqual(2);

    for (const u of res.body.users) {
      expect(u.passwordHash).toBeUndefined();
      expect(u.password).toBeUndefined();
      expect(u.evaluations).toBeUndefined();
      expect(u.clinicalNotes).toBeUndefined();
      expect(u.roles).toBeDefined();
    }
  });

  it("4. Permite a ADMIN cambiar rol de estudiante a PSYCHOLOGIST y registra auditoría (RF-AUTH-05/CA-02, CA-03)", async () => {
    const res = await request(app.getHttpServer())
      .patch(`/admin/users/${studentId}/role`)
      .set("Origin", "http://localhost:3000")
      .set(
        "Cookie",
        `${COOKIE_NAMES.SESSION}=${adminToken}; ${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      )
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        role: UserRole.PSYCHOLOGIST,
        clinicalAuthorizationEvidence: "CPsP-12345",
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user.roles).toContain(UserRole.PSYCHOLOGIST);

    // Verificar evento en auditoría
    const roleEvent = auditLog.find(
      (e) => e.action === "ROLE_ASSIGNED" && e.entityId === studentId,
    );
    expect(roleEvent).toBeDefined();
    expect(roleEvent.actorId).toBe(adminId);
    expect(roleEvent.actorRole).toBe(UserRole.ADMIN);
  });

  it("5. Rechaza rol institucional inválido con HTTP 400 (ZodValidationPipe)", async () => {
    const res = await request(app.getHttpServer())
      .patch(`/admin/users/${studentId}/role`)
      .set("Origin", "http://localhost:3000")
      .set(
        "Cookie",
        `${COOKIE_NAMES.SESSION}=${adminToken}; ${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      )
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ role: "SUPER_HACKER" });

    expect(res.status).toBe(400);
    const msg = res.body.error?.message || res.body.message;
    expect(msg).toContain("Fallo de validación");
  });

  it("6. Permite a ADMIN suspender una cuenta, e invalida inmediatamente todas sus sesiones activas (RF-ADMIN-01/CA-02, RNF-SEC-03, RNF-SEC-05)", async () => {
    // Restaurar sesión activa del usuario para probar la invalidación tras suspensión
    inMemorySessions.set(hashSessionToken(studentToken), {
      id: "sess-student-1",
      userId: studentId,
      tokenHash: hashSessionToken(studentToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      isValid: true,
      user: inMemoryUsers.get(studentId),
    });

    // Sesión previa del estudiante
    const sessionBefore = inMemorySessions.get(hashSessionToken(studentToken));
    expect(sessionBefore.isValid).toBe(true);

    const res = await request(app.getHttpServer())
      .patch(`/admin/users/${studentId}/status`)
      .set("Origin", "http://localhost:3000")
      .set(
        "Cookie",
        `${COOKIE_NAMES.SESSION}=${adminToken}; ${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      )
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        status: AccountStatus.SUSPENDED,
        reason: "Infracción a normas universitarias",
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user.status).toBe(AccountStatus.SUSPENDED);

    // Verificar que la sesión en memoria fue invalidada
    const sessionAfter = inMemorySessions.get(hashSessionToken(studentToken));
    expect(sessionAfter.isValid).toBe(false);

    // Verificar evento en auditoría
    const suspendEvent = auditLog.find(
      (e) => e.action === "ACCOUNT_SUSPENDED" && e.entityId === studentId,
    );
    expect(suspendEvent).toBeDefined();
    expect(suspendEvent.actorId).toBe(adminId);
  });

  it("7. Cuenta suspendida es bloqueada inmediatamente en peticiones posteriores (RNF-SEC-03)", async () => {
    const res = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentToken}`);

    // Con sesión invalidada responde 401
    expect(res.status).toBe(401);
  });

  it("8. Administrador no puede auto-suspenderse ni auto-degradar su propia cuenta (RF-ADMIN-01)", async () => {
    const resStatus = await request(app.getHttpServer())
      .patch(`/admin/users/${adminId}/status`)
      .set("Origin", "http://localhost:3000")
      .set(
        "Cookie",
        `${COOKIE_NAMES.SESSION}=${adminToken}; ${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      )
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ status: AccountStatus.SUSPENDED });

    expect(resStatus.status).toBe(403);
    const msgStatus = resStatus.body.error?.message || resStatus.body.message;
    expect(msgStatus).toContain(
      "No puedes suspender o desactivar tu propia cuenta",
    );

    const resRole = await request(app.getHttpServer())
      .patch(`/admin/users/${adminId}/role`)
      .set("Origin", "http://localhost:3000")
      .set(
        "Cookie",
        `${COOKIE_NAMES.SESSION}=${adminToken}; ${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      )
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ role: UserRole.STUDENT });

    expect(resRole.status).toBe(403);
    const msgRole = resRole.body.error?.message || resRole.body.message;
    expect(msgRole).toContain("No puedes degradar tu propia cuenta");
  });
});
