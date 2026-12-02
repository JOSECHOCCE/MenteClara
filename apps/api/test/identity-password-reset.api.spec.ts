import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  vi,
} from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import {
  EMAIL_PORT,
  CapturedEmailAdapter,
} from "../src/identity/email/index.js";
import {
  UserRole,
  AccountStatus,
  hashPassword,
  hashPasswordResetToken,
  generatePasswordResetToken,
} from "@campusmente/contracts";

describe("Flujo HTTP de Recuperación y Restablecimiento de Contraseña (CM-IDN-007 / RF-AUTH-04, HU-AUTH-03, RNF-SEC-02, RNF-SEC-03)", () => {
  let app: INestApplication;
  let emailAdapter: CapturedEmailAdapter;

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryResetTokens = new Map<string, any>();

  const INITIAL_PASSWORD = "PasswordOriginal2026!";
  const NEW_PASSWORD = "PasswordNuevaSegura2026#";

  beforeAll(async () => {
    inMemoryUsers.clear();
    inMemorySessions.clear();
    inMemoryResetTokens.clear();

    const initialPasswordHash = await hashPassword(INITIAL_PASSWORD);

    const activeUser = {
      id: "usr-pwd-reset-001",
      email: "estudiante.olvido@unsch.edu.pe",
      fullName: "Carlos Olvidadizo",
      passwordHash: initialPasswordHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT } }],
    };

    const suspendedUser = {
      id: "usr-pwd-reset-002",
      email: "usuario.suspendido@unsch.edu.pe",
      fullName: "Usuario Suspendido",
      passwordHash: initialPasswordHash,
      status: AccountStatus.SUSPENDED,
      createdAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT } }],
    };

    inMemoryUsers.set(activeUser.email, activeUser);
    inMemoryUsers.set(activeUser.id, activeUser);
    inMemoryUsers.set(suspendedUser.email, suspendedUser);
    inMemoryUsers.set(suspendedUser.id, suspendedUser);

    const mockPrisma = {
      $connect: vi.fn().mockResolvedValue(undefined),
      $disconnect: vi.fn().mockResolvedValue(undefined),
      auditEvent: {
        create: vi.fn().mockResolvedValue({ id: "audit-pwd-1" }),
      },
      role: {
        findUnique: vi.fn().mockResolvedValue({
          id: "role-student-uuid",
          code: UserRole.STUDENT,
        }),
      },
      user: {
        findUnique: vi.fn(
          async (params: { where: { email?: string; id?: string } }) => {
            if (params.where.email) {
              return inMemoryUsers.get(params.where.email) || null;
            }
            if (params.where.id) {
              return inMemoryUsers.get(params.where.id) || null;
            }
            return null;
          },
        ),
        update: vi.fn(async (params: { where: { id: string }; data: any }) => {
          const existing = inMemoryUsers.get(params.where.id);
          if (!existing) throw new Error("User not found");
          const updated = { ...existing, ...params.data };
          inMemoryUsers.set(existing.email, updated);
          inMemoryUsers.set(existing.id, updated);
          return updated;
        }),
      },
      session: {
        create: vi.fn(async (params: { data: any }) => {
          const session = {
            id: `sess-${Date.now()}-${Math.random()}`,
            ...params.data,
            createdAt: new Date(),
          };
          inMemorySessions.set(session.tokenHash, session);
          return session;
        }),
        findUnique: vi.fn(async (params: { where: { tokenHash?: string } }) => {
          if (params.where.tokenHash) {
            const sess = inMemorySessions.get(params.where.tokenHash);
            if (!sess) return null;
            const user = inMemoryUsers.get(sess.userId);
            return { ...sess, user };
          }
          return null;
        }),
        update: vi.fn(async (params: { where: { id: string }; data: any }) => {
          for (const [hash, sess] of inMemorySessions.entries()) {
            if (sess.id === params.where.id) {
              const updated = { ...sess, ...params.data };
              inMemorySessions.set(hash, updated);
              return updated;
            }
          }
          return null;
        }),
        updateMany: vi.fn(
          async (params: { where: { userId?: string }; data: any }) => {
            let count = 0;
            for (const [hash, sess] of inMemorySessions.entries()) {
              if (sess.userId === params.where.userId) {
                inMemorySessions.set(hash, { ...sess, ...params.data });
                count++;
              }
            }
            return { count };
          },
        ),
      },
      passwordResetToken: {
        create: vi.fn(async (params: { data: any }) => {
          const tokenRecord = {
            id: `tok-${Date.now()}-${Math.random()}`,
            ...params.data,
            createdAt: new Date(),
          };
          inMemoryResetTokens.set(tokenRecord.tokenHash, tokenRecord);
          return tokenRecord;
        }),
        findUnique: vi.fn(async (params: { where: { tokenHash?: string } }) => {
          if (params.where.tokenHash) {
            const tok = inMemoryResetTokens.get(params.where.tokenHash);
            if (!tok) return null;
            const user = inMemoryUsers.get(tok.userId);
            return { ...tok, user };
          }
          return null;
        }),
        update: vi.fn(async (params: { where: { id: string }; data: any }) => {
          for (const [hash, tok] of inMemoryResetTokens.entries()) {
            if (tok.id === params.where.id) {
              const updated = { ...tok, ...params.data };
              inMemoryResetTokens.set(hash, updated);
              return updated;
            }
          }
          return null;
        }),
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

    emailAdapter = app.get<CapturedEmailAdapter>(EMAIL_PORT);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    // Limpia la bandeja demo antes de cada prueba
    await emailAdapter.clear();
  });

  it("1. POST /auth/forgot-password devuelve mensaje genérico uniforme si el correo no existe (anti-enumeración RF-AUTH-04/CA-01, HU-AUTH-03/CA-01)", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/forgot-password")
      .send({ email: "inexistente.total@unsch.edu.pe" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain("Si la cuenta existe y está activa");

    // Verificar que NO se emitió ningún correo en la bandeja demo
    const captured = await emailAdapter.findAll();
    expect(captured.length).toBe(0);
  });

  it("2. POST /auth/forgot-password despacha correo con token y URL de recuperación cuando la cuenta existe y está activa", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/forgot-password")
      .send({ email: "estudiante.olvido@unsch.edu.pe" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain("Si la cuenta existe y está activa");

    // Verificar que SÍ se capturó el correo
    const captured = await emailAdapter.findAll();
    expect(captured.length).toBe(1);
    expect(captured[0].to).toBe("estudiante.olvido@unsch.edu.pe");
    expect(captured[0].subject).toContain("Restablecimiento de contraseña");
    expect(captured[0].text).toContain("Carlos Olvidadizo");
    expect(captured[0].text).toContain("/auth/reset-password?token=");
    expect(captured[0].resetTokenPreview).toBeDefined();
  });

  it("3. POST /auth/reset-password rechaza contraseñas que no cumplen la política de longitud mínima (RF-AUTH-01/CA-02)", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/reset-password")
      .send({
        token: "token-suficientemente-largo-123456",
        newPassword: "corta",
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.message).toBeDefined();
  });

  it("4. POST /auth/reset-password rechaza tokens inexistentes con HTTP 400 (HU-AUTH-03/CA-02)", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/reset-password")
      .send({
        token: "token-falso-que-no-existe-en-el-sistema-123456",
        newPassword: NEW_PASSWORD,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe("INVALID_RESET_TOKEN");
  });

  it("5. Flujo completo: solicitar restablecimiento, cambiar contraseña, verificar nuevo login e invalidación de sesiones previas", async () => {
    // Paso A: Crear una sesión previa para el usuario activo (simulando un login anterior)
    const loginPre = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "estudiante.olvido@unsch.edu.pe",
        password: INITIAL_PASSWORD,
      });

    expect(loginPre.status).toBe(200);
    const prevCookie = loginPre.headers["set-cookie"]?.[0];
    expect(prevCookie).toBeDefined();

    // Comprobar que la sesión previa es válida
    const meBefore = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", prevCookie);
    expect(meBefore.status).toBe(200);
    expect(meBefore.body.user.email).toBe("estudiante.olvido@unsch.edu.pe");

    // Paso B: Solicitar restablecimiento
    const forgotRes = await request(app.getHttpServer())
      .post("/auth/forgot-password")
      .send({ email: "estudiante.olvido@unsch.edu.pe" });

    expect(forgotRes.status).toBe(200);

    // Obtener el correo capturado
    const latestEmail = await emailAdapter.findLatestByRecipient(
      "estudiante.olvido@unsch.edu.pe",
    );
    expect(latestEmail).toBeDefined();

    // Extraer el token de la URL en el texto del correo: /auth/reset-password?token=XYZ
    const match = latestEmail!.text.match(/token=([a-zA-Z0-9_-]+)/);
    expect(match).not.toBeNull();
    const extractedToken = match![1];

    // Paso C: Restablecer contraseña con el token
    const resetRes = await request(app.getHttpServer())
      .post("/auth/reset-password")
      .send({
        token: extractedToken,
        newPassword: NEW_PASSWORD,
      });

    expect(resetRes.status).toBe(200);
    expect(resetRes.body.success).toBe(true);
    expect(resetRes.body.message).toContain("restablecida exitosamente");

    // Paso D: Verificar que la sesión previa quedó invalidada (RNF-SEC-03, RF-AUTH-04/CA-03)
    const meAfter = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", prevCookie);
    expect(meAfter.status).toBe(401);

    // Paso E: La contraseña anterior ya NO funciona
    const oldLoginFail = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "estudiante.olvido@unsch.edu.pe",
        password: INITIAL_PASSWORD,
      });
    expect(oldLoginFail.status).toBe(401);

    // Paso F: La nueva contraseña funciona exitosamente
    const newLoginSuccess = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "estudiante.olvido@unsch.edu.pe",
        password: NEW_PASSWORD,
      });
    expect(newLoginSuccess.status).toBe(200);
    expect(newLoginSuccess.body.user.email).toBe(
      "estudiante.olvido@unsch.edu.pe",
    );

    // Paso G: Re-uso del mismo token debe ser rechazado con HTTP 400 (HU-AUTH-03/CA-02)
    const reuseAttempt = await request(app.getHttpServer())
      .post("/auth/reset-password")
      .send({
        token: extractedToken,
        newPassword: "OtraPasswordMas2026#",
      });
    expect(reuseAttempt.status).toBe(400);
    expect(reuseAttempt.body.error).toBeDefined();
    expect(reuseAttempt.body.error.code).toBe("INVALID_RESET_TOKEN");
  });

  it("6. POST /auth/reset-password rechaza tokens expirados con HTTP 400 (RF-AUTH-04/CA-02, HU-AUTH-03/CA-02)", async () => {
    // Generar manualmente un token expirado en memoria
    const rawExpiredToken = generatePasswordResetToken();
    const tokenHash = hashPasswordResetToken(rawExpiredToken);

    inMemoryResetTokens.set(tokenHash, {
      id: "tok-expired-123",
      userId: "usr-pwd-reset-001",
      tokenHash,
      expiresAt: new Date(Date.now() - 5000), // Ya expiró hace 5s
      consumedAt: null,
      createdAt: new Date(Date.now() - 1000000),
    });

    const res = await request(app.getHttpServer())
      .post("/auth/reset-password")
      .send({
        token: rawExpiredToken,
        newPassword: "ValidaPassword2026#",
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe("EXPIRED_RESET_TOKEN");
  });
});
