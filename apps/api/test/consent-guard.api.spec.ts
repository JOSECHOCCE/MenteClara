import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { Test, TestingModule } from "@nestjs/testing";
import { Controller, Get, INestApplication } from "@nestjs/common";
import express from "express";
import request from "supertest";
import cookieParser from "cookie-parser";
import { AppModule } from "../src/app.module.js";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service.js";
import {
  UserRole,
  AccountStatus,
  ConsentCode,
  ConsentStatus,
  ConsentVersionStatus,
  CANONICAL_CONSENT_VERSIONS,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  ApiErrorCode,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";
import { generateCsrfToken } from "../src/common/security/cookies/cookie-security.js";
import { RequireConsent } from "../src/common/security/decorators/require-consent.decorator.js";

/**
 * Controlador de prueba para verificar endpoints protegidos por @RequireConsent (CM-IDN-010)
 */
@Controller("demo-protected")
class DemoProtectedController {
  @Get("open-resource")
  getOpenResource() {
    return { ok: true, resource: "open-resource-content" };
  }

  @Get("evaluation")
  @RequireConsent(ConsentCode.GENERAL_PRIVACY)
  getEvaluation() {
    return { ok: true, module: "PHQ9_GAD7_EVALUATION" };
  }

  @Get("copilot")
  @RequireConsent(ConsentCode.LLM_LIMITS)
  getCopilot() {
    return { ok: true, module: "AI_COPILOT_ORIENTATION" };
  }

  @Get("qr-card")
  @RequireConsent(ConsentCode.QR_SHARING)
  getQrCard() {
    return { ok: true, module: "QR_REFERRAL_CARD" };
  }

  @Get("clinical-session")
  @RequireConsent(ConsentCode.GENERAL_PRIVACY, ConsentCode.LLM_LIMITS)
  getClinicalSession() {
    return { ok: true, module: "COMBINED_EVALUATION_AND_LLM" };
  }
}

describe("ConsentGuard HTTP API Integration (CM-IDN-010 / RF-AUTH-06, RF-LLM-01, RNF-PRI-10, HU-AUTH-04)", () => {
  let app: INestApplication;

  const studentId = "00000000-0000-4000-8000-000000000020";
  const studentToken = "student-guard-test-token-32bytes-1";
  const validCsrfToken = generateCsrfToken();

  const inMemoryConsentVersions = new Map<string, any>();
  const inMemoryUserConsents = new Map<string, any>();
  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const auditLog: any[] = [];

  beforeAll(async () => {
    inMemoryConsentVersions.clear();
    inMemoryUserConsents.clear();
    inMemoryUsers.clear();
    inMemorySessions.clear();
    auditLog.length = 0;

    // 1. Inicializar versiones canónicas v1.0
    for (const cv of CANONICAL_CONSENT_VERSIONS) {
      const id = `cv-${cv.code.toLowerCase()}-${cv.version}`;
      inMemoryConsentVersions.set(`${cv.code}_${cv.version}`, {
        id,
        code: cv.code,
        version: cv.version,
        title: cv.title,
        description: cv.description,
        contentMarkdown: cv.contentMarkdown,
        requiredFor: cv.requiredFor,
        effectiveFrom: new Date(Date.now() - 60000),
        effectiveTo: null,
        status: ConsentVersionStatus.PUBLISHED,
      });
    }

    // 2. Inicializar estudiante y sesión
    const pwHash = await hashPassword("Segura2026!Password");
    const studentUser = {
      id: studentId,
      email: "estudiante.guard@unsch.edu.pe",
      fullName: "Estudiante Guard Test",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    };
    inMemoryUsers.set(studentId, studentUser);

    const tokenHash = hashSessionToken(studentToken);
    inMemorySessions.set(tokenHash, {
      id: "session-guard-1",
      userId: studentId,
      tokenHash,
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastSeenAt: new Date(),
      user: studentUser,
    });

    // 3. Mock de PrismaService
    const mockPrisma = {
      user: {
        findUnique: vi.fn(async ({ where }) => {
          if (where.id) return inMemoryUsers.get(where.id) || null;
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
      },
      consentVersion: {
        findMany: vi.fn(async ({ where: _where }) => {
          const now = new Date();
          return Array.from(inMemoryConsentVersions.values()).filter((v) => {
            if (v.status !== ConsentVersionStatus.PUBLISHED) return false;
            if (v.effectiveFrom > now) return false;
            if (v.effectiveTo && v.effectiveTo <= now) return false;
            return true;
          });
        }),
        findUnique: vi.fn(async ({ where }) => {
          if (where.code_version) {
            return (
              inMemoryConsentVersions.get(
                `${where.code_version.code}_${where.code_version.version}`,
              ) || null
            );
          }
          return null;
        }),
      },
      userConsent: {
        findMany: vi.fn(async ({ where }) => {
          return Array.from(inMemoryUserConsents.values()).filter(
            (uc) =>
              uc.userId === where.userId &&
              where.consentVersionId.in.includes(uc.consentVersionId),
          );
        }),
        findUnique: vi.fn(async ({ where }) => {
          if (where.userId_consentVersionId) {
            const key = `${where.userId_consentVersionId.userId}_${where.userId_consentVersionId.consentVersionId}`;
            return inMemoryUserConsents.get(key) || null;
          }
          return null;
        }),
        create: vi.fn(async ({ data }) => {
          const id = `uc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const record = { id, ...data };
          const key = `${data.userId}_${data.consentVersionId}`;
          inMemoryUserConsents.set(key, record);
          return record;
        }),
        update: vi.fn(async ({ where, data }) => {
          const existing = Array.from(inMemoryUserConsents.values()).find(
            (uc) => uc.id === where.id,
          );
          if (existing) {
            Object.assign(existing, data);
            return existing;
          }
          return null;
        }),
      },
      auditEvent: {
        create: vi.fn(async ({ data }) => {
          const event = { id: `audit-${Date.now()}`, ...data };
          auditLog.push(event);
          return event;
        }),
      },
      idempotencyRecord: {
        findUnique: vi.fn(async () => null),
        create: vi.fn(async () => ({})),
      },
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [DemoProtectedController],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.use(express.json());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const authCookie = `${COOKIE_NAMES.SESSION}=${studentToken}; ${COOKIE_NAMES.CSRF}=${validCsrfToken}`;

  it("permite el acceso a recursos abiertos autenticados sin requerir ningún consentimiento", async () => {
    const res = await request(app.getHttpServer())
      .get("/demo-protected/open-resource")
      .set("Cookie", authCookie);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.resource).toBe("open-resource-content");
  });

  it("deniega acceso con HTTP 422 CONSENT_REQUIRED a /demo-protected/evaluation si falta GENERAL_PRIVACY (RF-AUTH-06/CA-01)", async () => {
    const res = await request(app.getHttpServer())
      .get("/demo-protected/evaluation")
      .set("Cookie", authCookie);

    expect(res.status).toBe(422);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe(ApiErrorCode.CONSENT_REQUIRED);
    expect(res.body.data?.requiredConsents).toContain(
      ConsentCode.GENERAL_PRIVACY,
    );
  });

  it("deniega acceso con HTTP 422 CONSENT_REQUIRED a /demo-protected/copilot si falta LLM_LIMITS (RF-LLM-01/CA-01)", async () => {
    const res = await request(app.getHttpServer())
      .get("/demo-protected/copilot")
      .set("Cookie", authCookie);

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe(ApiErrorCode.CONSENT_REQUIRED);
    expect(res.body.data?.requiredConsents).toContain(ConsentCode.LLM_LIMITS);
  });

  it("deniega acceso con HTTP 422 CONSENT_REQUIRED a /demo-protected/qr-card si falta QR_SHARING", async () => {
    const res = await request(app.getHttpServer())
      .get("/demo-protected/qr-card")
      .set("Cookie", authCookie);

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe(ApiErrorCode.CONSENT_REQUIRED);
    expect(res.body.data?.requiredConsents).toContain(ConsentCode.QR_SHARING);
  });

  it("habilita el acceso a /evaluation inmediatamente tras aceptar GENERAL_PRIVACY (HU-AUTH-04/CA-02)", async () => {
    // 1. Aceptar GENERAL_PRIVACY v1.0
    const acceptRes = await request(app.getHttpServer())
      .post("/consents/accept")
      .set("Cookie", authCookie)
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        consentCode: ConsentCode.GENERAL_PRIVACY,
        version: "1.0",
      });

    expect(acceptRes.status).toBe(201);
    expect(acceptRes.body.data.status).toBe(ConsentStatus.ACCEPTED);

    // 2. Ahora /demo-protected/evaluation debe responder 200
    const evalRes = await request(app.getHttpServer())
      .get("/demo-protected/evaluation")
      .set("Cookie", authCookie);

    expect(evalRes.status).toBe(200);
    expect(evalRes.body.ok).toBe(true);
    expect(evalRes.body.module).toBe("PHQ9_GAD7_EVALUATION");

    // 3. Pero copilot sigue denegado (requiere LLM_LIMITS)
    const copilotRes = await request(app.getHttpServer())
      .get("/demo-protected/copilot")
      .set("Cookie", authCookie);
    expect(copilotRes.status).toBe(422);
  });

  it("habilita copilot tras aceptar LLM_LIMITS pero deniega QR si falta QR_SHARING", async () => {
    // 1. Aceptar LLM_LIMITS v1.0
    const acceptRes = await request(app.getHttpServer())
      .post("/consents/accept")
      .set("Cookie", authCookie)
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        consentCode: ConsentCode.LLM_LIMITS,
        version: "1.0",
      });

    expect(acceptRes.status).toBe(201);
    expect(acceptRes.body.data.status).toBe(ConsentStatus.ACCEPTED);

    // 2. Copilot habilitado
    const copilotRes = await request(app.getHttpServer())
      .get("/demo-protected/copilot")
      .set("Cookie", authCookie);
    expect(copilotRes.status).toBe(200);
    expect(copilotRes.body.ok).toBe(true);

    // 3. QR sigue bloqueado
    const qrRes = await request(app.getHttpServer())
      .get("/demo-protected/qr-card")
      .set("Cookie", authCookie);
    expect(qrRes.status).toBe(422);
  });

  it("permite endpoint con múltiples requisitos una vez aceptados todos", async () => {
    // Ya tiene GENERAL_PRIVACY y LLM_LIMITS
    const combinedRes = await request(app.getHttpServer())
      .get("/demo-protected/clinical-session")
      .set("Cookie", authCookie);

    expect(combinedRes.status).toBe(200);
    expect(combinedRes.body.module).toBe("COMBINED_EVALUATION_AND_LLM");
  });

  it("exige nueva aceptación (422) si la versión de un consentimiento se actualiza (RF-AUTH-06/CA-03)", async () => {
    // Publicar versión v2.0 de GENERAL_PRIVACY y remover v1.0 activa
    const oldV1 = inMemoryConsentVersions.get(
      `${ConsentCode.GENERAL_PRIVACY}_1.0`,
    );
    if (oldV1) {
      oldV1.effectiveTo = new Date(Date.now() - 1000); // Expirada
    }

    inMemoryConsentVersions.set(`${ConsentCode.GENERAL_PRIVACY}_2.0`, {
      id: "cv-general_privacy-2.0",
      code: ConsentCode.GENERAL_PRIVACY,
      version: "2.0",
      title: "Política General Actualizada v2.0",
      description: "Actualización material",
      contentMarkdown: "# Nueva versión 2.0",
      requiredFor: ["EVALUATION"],
      effectiveFrom: new Date(Date.now() - 5000),
      effectiveTo: null,
      status: ConsentVersionStatus.PUBLISHED,
    });

    // Ahora /demo-protected/evaluation debe denegar con 422 porque el usuario solo aceptó v1.0
    const evalRes = await request(app.getHttpServer())
      .get("/demo-protected/evaluation")
      .set("Cookie", authCookie);

    expect(evalRes.status).toBe(422);
    expect(evalRes.body.error.code).toBe(ApiErrorCode.CONSENT_REQUIRED);
    expect(evalRes.body.data?.requiredConsents).toContain(
      ConsentCode.GENERAL_PRIVACY,
    );
  });
});
