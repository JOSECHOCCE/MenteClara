import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import { IdentityModule } from "../src/identity/identity.module.js";
import { GoogleOidcService } from "../src/identity/google-oidc.service.js";
import {
  UserRole,
  AccountStatus,
  ApiErrorCode,
  COOKIE_NAMES,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";

describe("Sesiones y Autenticación HTTP (CM-IDN-003 / POST /auth/login, POST /auth/logout, GET /auth/me)", () => {
  let app: INestApplication;
  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();

  beforeAll(async () => {
    inMemoryUsers.clear();
    inMemorySessions.clear();

    const activeUserPasswordHash = await hashPassword("PasswordValida2026!");
    const suspendedUserPasswordHash = await hashPassword(
      "PasswordSuspendido2026!",
    );

    const userActive = {
      id: "usr-active-001",
      email: "estudiante.activo@unsch.edu.pe",
      fullName: "Estudiante Activo",
      passwordHash: activeUserPasswordHash,
      passwordAuthEnabled: true,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT } }],
    };

    const userSuspended = {
      id: "usr-suspended-002",
      email: "estudiante.suspendido@unsch.edu.pe",
      fullName: "Estudiante Suspendido",
      passwordHash: suspendedUserPasswordHash,
      status: AccountStatus.SUSPENDED,
      createdAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT } }],
    };

    inMemoryUsers.set(userActive.email, userActive);
    inMemoryUsers.set(userSuspended.email, userSuspended);

    const mockPrisma = {
      $connect: vi.fn().mockResolvedValue(undefined),
      $disconnect: vi.fn().mockResolvedValue(undefined),
      externalIdentity: {
        findUnique: vi.fn().mockResolvedValue({ user: userActive }),
      },
      auditEvent: {
        create: vi.fn().mockResolvedValue({ id: "audit-session-1" }),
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
              for (const u of inMemoryUsers.values()) {
                if (u.id === params.where.id) return u;
              }
            }
            return null;
          },
        ),
        update: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      session: {
        create: vi.fn(async (params: { data: any }) => {
          const session = {
            id: `sess-${Date.now()}-${Math.random().toString(36).substring(7)}`,
            userId: params.data.userId,
            tokenHash: params.data.tokenHash,
            userAgent: params.data.userAgent,
            ipHash: params.data.ipHash,
            isValid: params.data.isValid ?? true,
            expiresAt: params.data.expiresAt,
            createdAt: new Date(),
            lastActivityAt: new Date(),
          };
          inMemorySessions.set(params.data.tokenHash, session);
          return session;
        }),
        findUnique: vi.fn(async (params: { where: { tokenHash: string } }) => {
          const session = inMemorySessions.get(params.where.tokenHash);
          if (!session) return null;

          let user = null;
          for (const u of inMemoryUsers.values()) {
            if (u.id === session.userId) {
              user = u;
              break;
            }
          }

          return {
            ...session,
            user,
          };
        }),
        updateMany: vi.fn(
          async (params: {
            where: { tokenHash: string; isValid?: boolean };
            data: any;
          }) => {
            const session = inMemorySessions.get(params.where.tokenHash);
            if (session) {
              session.isValid = params.data.isValid;
              return { count: 1 };
            }
            return { count: 0 };
          },
        ),
      },
      userRoleAssignment: {
        create: vi.fn().mockResolvedValue({ id: "ura-mock-1" }),
      },
      $transaction: vi.fn(
        async (callback: (tx: any) => Promise<unknown>): Promise<unknown> =>
          callback(mockPrisma),
      ),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule, IdentityModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideProvider(GoogleOidcService)
      .useValue({
        frontendOrigin: () => "https://campus.example",
        completeTransaction: vi
          .fn()
          .mockResolvedValue({
            provider: "GOOGLE",
            issuer: "https://accounts.google.com",
            subject: "synthetic-linked-subject",
            email: userActive.email,
          }),
      })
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

  // Real identity/session services over in-memory Prisma: no database integration claim.
  it("Google callback session hydrates on subsequent same-site /auth/me without weakening Strict", async () => {
    const callback = await request(app.getHttpServer())
      .get("/auth/google/callback?state=synthetic&code=synthetic")
      .expect(302);
    expect(callback.headers.location).toBe(
      "https://campus.example/dashboard/student",
    );
    const cookie = (callback.headers["set-cookie"] as unknown as string[]).find(
      (value) => value.startsWith("cm_session="),
    )!;
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain("HttpOnly");
    const me = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", cookie.split(";")[0]!)
      .expect(200);
    expect(me.body.user.id).toBe("usr-active-001");
    expect(me.body.user.roles).toEqual([UserRole.STUDENT]);
  });

  it("OAuth-only rejects even a matching legacy password with generic credentials error", async () => {
    const user = inMemoryUsers.get("estudiante.activo@unsch.edu.pe");
    user.passwordAuthEnabled = false;
    try {
      const response = await request(app.getHttpServer())
        .post("/auth/login")
        .send({ email: user.email, password: "PasswordValida2026!" })
        .expect(401);
      expect(response.body.error.code).toBe(ApiErrorCode.INVALID_CREDENTIALS);
      expect(response.headers["set-cookie"]).toBeUndefined();
    } finally {
      user.passwordAuthEnabled = true;
    }
  });

  let authenticatedCookie: string;

  it("1. Login exitoso: emite cookie HttpOnly y devuelve perfil seguro sin secretos (RF-AUTH-03/CA-01, RNF-SEC-05/CA-03)", async () => {
    const response = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "  estudiante.activo@unsch.edu.pe  ",
        password: "PasswordValida2026!",
      })
      .expect(200);

    expect(response.body.user).toBeDefined();
    expect(response.body.user.email).toBe("estudiante.activo@unsch.edu.pe");
    expect(response.body.user.roles).toContain(UserRole.STUDENT);

    // Cero secretos en cuerpo JSON
    expect(response.body.user.password).toBeUndefined();
    expect(response.body.user.passwordHash).toBeUndefined();

    // Verificación de cookie de sesión institucional HttpOnly (RNF-SEC-05/CA-03)
    const setCookieHeader = response.headers["set-cookie"];
    expect(setCookieHeader).toBeDefined();

    const sessionCookieStr = Array.isArray(setCookieHeader)
      ? setCookieHeader.find((c) => c.startsWith(`${COOKIE_NAMES.SESSION}=`))
      : setCookieHeader;

    expect(sessionCookieStr).toBeDefined();
    expect(sessionCookieStr).toContain(`${COOKIE_NAMES.SESSION}=`);
    expect(sessionCookieStr?.toLowerCase()).toContain("httponly");
    expect(sessionCookieStr?.toLowerCase()).toContain("samesite=strict");

    authenticatedCookie = sessionCookieStr!.split(";")[0];
  });

  it("2. Verificación de persistencia: la base de datos almacena el tokenHash SHA-256 y nunca el token plano (RNF-SEC-02/CA-01)", () => {
    const rawToken = authenticatedCookie.replace(
      `${COOKIE_NAMES.SESSION}=`,
      "",
    );
    const tokenHash = hashSessionToken(rawToken);

    const storedSession = inMemorySessions.get(tokenHash);
    expect(storedSession).toBeDefined();
    expect(storedSession.tokenHash).toBe(tokenHash);
    expect(storedSession.isValid).toBe(true);
  });

  it("3. Acceso a ruta protegida (/auth/me) con cookie válida (RF-AUTH-03/CA-01, HU-AUTH-02/CA-01)", async () => {
    const response = await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", authenticatedCookie)
      .expect(200);

    expect(response.body.user).toBeDefined();
    expect(response.body.user.id).toBe("usr-active-001");
    expect(response.body.user.email).toBe("estudiante.activo@unsch.edu.pe");
    expect(response.body.user.roles).toContain(UserRole.STUDENT);
  });

  it("4. Rechazo de credenciales incorrectas con mensaje genérico sin enumeración de cuentas (RF-AUTH-03/CA-02, HU-AUTH-02/CA-02)", async () => {
    // Contraseña incorrecta
    const wrongPassRes = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "estudiante.activo@unsch.edu.pe",
        password: "PasswordEquivocada123!",
      })
      .expect(401);

    expect(wrongPassRes.body.error.code).toBe(ApiErrorCode.INVALID_CREDENTIALS);
    expect(wrongPassRes.body.error.message).toContain(
      "Correo electrónico o contraseña incorrectos",
    );

    // Correo inexistente (debe responder exactamente el mismo mensaje genérico)
    const nonexistentEmailRes = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "no.existe@unsch.edu.pe",
        password: "PasswordValida2026!",
      })
      .expect(401);

    expect(nonexistentEmailRes.body.error.code).toBe(
      ApiErrorCode.INVALID_CREDENTIALS,
    );
    expect(nonexistentEmailRes.body.error.message).toBe(
      wrongPassRes.body.error.message,
    );
  });

  it("5. Bloqueo de usuario suspendido con HTTP 403 (RF-AUTH-03, RNF-SEC-03)", async () => {
    const response = await request(app.getHttpServer())
      .post("/auth/login")
      .send({
        email: "estudiante.suspendido@unsch.edu.pe",
        password: "PasswordSuspendido2026!",
      })
      .expect(403);

    expect(response.body.error.code).toBe(ApiErrorCode.FORBIDDEN);
    expect(response.body.error.message).toContain("Cuenta suspendida");
  });

  it("6. Cierre de sesión (logout): invalida la sesión en BD y limpia la cookie (RF-AUTH-03/CA-03, RNF-SEC-05/CA-01)", async () => {
    const rawToken = authenticatedCookie.replace(
      `${COOKIE_NAMES.SESSION}=`,
      "",
    );
    const tokenHash = hashSessionToken(rawToken);

    const logoutResponse = await request(app.getHttpServer())
      .post("/auth/logout")
      .set("Cookie", authenticatedCookie)
      .expect(200);

    expect(logoutResponse.body.success).toBe(true);
    expect(logoutResponse.body.message).toContain("Sesión cerrada");

    // Sesión invalidada en la base de datos
    const sessionAfterLogout = inMemorySessions.get(tokenHash);
    expect(sessionAfterLogout.isValid).toBe(false);

    // Cookie limpiada en la cabecera
    const clearCookieHeader = logoutResponse.headers["set-cookie"];
    expect(clearCookieHeader).toBeDefined();
    const sessionClear = Array.isArray(clearCookieHeader)
      ? clearCookieHeader.find((c) => c.startsWith(`${COOKIE_NAMES.SESSION}=`))
      : clearCookieHeader;
    expect(sessionClear).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/);
  });

  it("7. Rechazo de acceso a rutas protegidas tras logout con sesión invalidada (RF-AUTH-03/CA-04, RNF-SEC-05/CA-01)", async () => {
    await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", authenticatedCookie)
      .expect(401);
  });

  it("8. Rechazo de sesión expirada en el tiempo (RNF-SEC-05/CA-02)", async () => {
    const expiredToken = "my-expired-token-32bytes-secret";
    const expiredTokenHash = hashSessionToken(expiredToken);

    // Sesión caducada hace 1 hora
    inMemorySessions.set(expiredTokenHash, {
      id: "sess-expired-1",
      userId: "usr-active-001",
      tokenHash: expiredTokenHash,
      isValid: true,
      expiresAt: new Date(Date.now() - 3600000),
      createdAt: new Date(Date.now() - 7200000),
      lastActivityAt: new Date(Date.now() - 3600000),
    });

    await request(app.getHttpServer())
      .get("/auth/me")
      .set("Cookie", `${COOKIE_NAMES.SESSION}=${expiredToken}`)
      .expect(401);
  });
});
