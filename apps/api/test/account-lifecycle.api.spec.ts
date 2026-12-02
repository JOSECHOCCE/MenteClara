import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  vi,
  beforeEach,
} from "vitest";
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
  AuditAction,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";
import { generateCsrfToken } from "../src/common/security/cookies/cookie-security.js";

describe("Account Lifecycle HTTP API Integration (CM-IDN-012 / RF-AUTH-08, RNF-PRI-05, HU-AUTH-05)", () => {
  let app: INestApplication;

  const studentId = "00000000-0000-4000-8000-000000000040";
  const studentToken = "student-lifecycle-token-32bytes-1";
  const rawPassword = "Segura2026!Password";
  const validCsrfToken = generateCsrfToken();

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryDeletionRequests = new Map<string, any>();
  const auditLog: any[] = [];

  beforeAll(async () => {
    inMemoryUsers.clear();
    inMemorySessions.clear();
    inMemoryDeletionRequests.clear();
    auditLog.length = 0;

    const pwHash = await hashPassword(rawPassword);
    const studentUser = {
      id: studentId,
      email: "estudiante.lifecycle@unsch.edu.pe",
      fullName: "Estudiante Ciclo de Vida",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    };
    inMemoryUsers.set(studentId, studentUser);

    const tokenHash = hashSessionToken(studentToken);
    inMemorySessions.set(tokenHash, {
      id: "session-lifecycle-1",
      userId: studentId,
      tokenHash,
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastSeenAt: new Date(),
      user: studentUser,
    });

    const mockPrisma = {
      user: {
        findUnique: vi.fn(async ({ where, include }) => {
          if (where.id) {
            const u = inMemoryUsers.get(where.id);
            if (!u) return null;
            if (include?.userRoles) {
              return { ...u, userRoles: u.userRoles };
            }
            return u;
          }
          if (where.email) {
            for (const u of inMemoryUsers.values()) {
              if (u.email.toLowerCase() === where.email.toLowerCase()) return u;
            }
          }
          return null;
        }),
        update: vi.fn(async ({ where, data }) => {
          const u = inMemoryUsers.get(where.id);
          if (u) {
            Object.assign(u, data);
            return u;
          }
          return null;
        }),
      },
      session: {
        findUnique: vi.fn(async ({ where, include }) => {
          const s = inMemorySessions.get(where.tokenHash);
          if (!s) return null;
          if (include?.user) {
            return { ...s, user: inMemoryUsers.get(s.userId) };
          }
          return s;
        }),
        update: vi.fn(async ({ where, data }) => {
          const s = inMemorySessions.get(where.tokenHash);
          if (s) Object.assign(s, data);
          return s;
        }),
        updateMany: vi.fn(async ({ where, data }) => {
          let count = 0;
          for (const s of inMemorySessions.values()) {
            if (s.userId === where.userId && s.isValid) {
              Object.assign(s, data);
              count++;
            }
          }
          return { count };
        }),
        create: vi.fn(async ({ data }) => {
          const id = `session-${Date.now()}`;
          const rec = { id, ...data, createdAt: new Date() };
          inMemorySessions.set(data.tokenHash, rec);
          return rec;
        }),
      },
      deletionRequest: {
        create: vi.fn(async ({ data }) => {
          const id = `del-${Date.now()}`;
          const rec = { id, ...data };
          inMemoryDeletionRequests.set(id, rec);
          return rec;
        }),
        findMany: vi.fn(async () =>
          Array.from(inMemoryDeletionRequests.values()),
        ),
      },
      auditEvent: {
        create: vi.fn(async ({ data }) => {
          const rec = {
            id: `audit-${Date.now()}`,
            ...data,
            createdAt: new Date(),
          };
          auditLog.push(rec);
          return rec;
        }),
      },
      consentVersion: {
        findMany: vi.fn(async () => []),
      },
      userConsent: {
        findMany: vi.fn(async () => []),
      },
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(express.json());
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  beforeEach(() => {
    // Restaurar usuario a ACTIVE para cada prueba
    const u = inMemoryUsers.get(studentId);
    if (u) u.status = AccountStatus.ACTIVE;

    const tokenHash = hashSessionToken(studentToken);
    const s = inMemorySessions.get(tokenHash);
    if (s) s.isValid = true;

    auditLog.length = 0;
    inMemoryDeletionRequests.clear();
  });

  it("1. POST /auth/me/deactivation rechaza si falta la confirmación explícita requerida (RF-AUTH-08/CA-01)", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/me/deactivation")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        confirmation: "SI_DESEO", // Incorrecto
        reason: "Descanso de semestre",
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
    expect(inMemoryUsers.get(studentId).status).toBe(AccountStatus.ACTIVE);
  });

  it("2. POST /auth/me/deactivation desactiva la cuenta, informa el tratamiento de datos y registra auditoría (RF-AUTH-08/CA-01, CA-03)", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/me/deactivation")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        confirmation: "CONFIRMAR_DESACTIVACION",
        reason: "Pausa en actividades académicas",
      });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe(AccountStatus.DEACTIVATED);
    expect(res.body.dataTreatmentNotice).toBeDefined();
    expect(res.body.dataTreatmentNotice.retainedData.length).toBeGreaterThan(0);
    expect(res.body.dataTreatmentNotice.purgedData.length).toBeGreaterThan(0);

    // Estado en base de datos actualizado
    expect(inMemoryUsers.get(studentId).status).toBe(AccountStatus.DEACTIVATED);

    // Sesiones activas invalidadas
    const tokenHash = hashSessionToken(studentToken);
    expect(inMemorySessions.get(tokenHash).isValid).toBe(false);

    // Auditoría registrada
    const audit = auditLog.find(
      (a) => a.action === AuditAction.ACCOUNT_DEACTIVATED,
    );
    expect(audit).toBeDefined();
    expect(audit.actorId).toBe(studentId);
  });

  it("3. La cuenta desactivada no puede iniciar sesión (RF-AUTH-08/CA-02)", async () => {
    // 3.1. Desactivar cuenta
    await request(app.getHttpServer())
      .post("/auth/me/deactivation")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        confirmation: "CONFIRMAR_DESACTIVACION",
      });

    // 3.2. Intentar login
    const loginRes = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "estudiante.lifecycle@unsch.edu.pe",
        password: rawPassword,
      });

    expect(loginRes.status).toBe(403);
    expect(loginRes.body.error).toBeDefined();
  });

  it("4. POST /auth/me/deletion-requests registra solicitud rastreable en base de datos y auditoría (RNF-PRI-05/CA-02, RF-AUTH-08)", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/me/deletion-requests")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        confirmation: "CONFIRMAR_ELIMINACION",
        reason: "Egresado de la universidad",
      });

    expect(res.status).toBe(202);
    expect(res.body.status).toBe("PENDING");
    expect(res.body.requestId).toBeDefined();
    expect(res.body.dataTreatmentNotice).toBeDefined();

    // Verificación de registro rastreable en base de datos
    expect(inMemoryDeletionRequests.size).toBe(1);
    const storedRequest = Array.from(inMemoryDeletionRequests.values())[0];
    expect(storedRequest.userId).toBe(studentId);
    expect(storedRequest.status).toBe("PENDING");

    // Auditoría emitida
    const audit = auditLog.find(
      (a) => a.action === AuditAction.ACCOUNT_DELETION_REQUESTED,
    );
    expect(audit).toBeDefined();
    expect(audit.actorId).toBe(studentId);
  });
});
