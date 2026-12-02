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
  ConsentCode,
  ConsentStatus,
  ConsentVersionStatus,
  CANONICAL_CONSENT_VERSIONS,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";
import { generateCsrfToken } from "../src/common/security/cookies/cookie-security.js";

describe("Consentimientos Informados HTTP API (CM-IDN-009 / RF-AUTH-06, RNF-PRI-02, HU-AUTH-04)", () => {
  let app: INestApplication;

  const studentId = "00000000-0000-4000-8000-000000000010";
  const studentToken = "student-consent-test-token-32bytes-1";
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

    // 1. Inicializar versiones canónicas en memoria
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
    const pwHash = await hashPassword("PasswordSegura2026!");
    const studentUser = {
      id: studentId,
      email: "estudiante.consent@unsch.edu.pe",
      fullName: "Estudiante Consentimiento",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    };
    inMemoryUsers.set(studentId, studentUser);

    inMemorySessions.set(hashSessionToken(studentToken), {
      id: "sess-student-consent-1",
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
      user: {
        findUnique: vi.fn(
          async (params: { where: { id?: string; email?: string } }) => {
            if (params.where.id)
              return inMemoryUsers.get(params.where.id) || null;
            return null;
          },
        ),
      },
      session: {
        findUnique: vi.fn(async (params: { where: { tokenHash: string } }) => {
          return inMemorySessions.get(params.where.tokenHash) || null;
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      consentVersion: {
        findMany: vi.fn(async () => {
          return Array.from(inMemoryConsentVersions.values()).filter(
            (v) => v.status === ConsentVersionStatus.PUBLISHED,
          );
        }),
        findUnique: vi.fn(
          async (params: {
            where: { code_version?: { code: string; version: string } };
          }) => {
            if (params.where.code_version) {
              const key = `${params.where.code_version.code}_${params.where.code_version.version}`;
              return inMemoryConsentVersions.get(key) || null;
            }
            return null;
          },
        ),
      },
      userConsent: {
        findMany: vi.fn(async (params: { where: { userId: string } }) => {
          const results: any[] = [];
          for (const uc of inMemoryUserConsents.values()) {
            if (uc.userId === params.where.userId) {
              results.push(uc);
            }
          }
          return results;
        }),
        findUnique: vi.fn(
          async (params: {
            where: {
              userId_consentVersionId?: {
                userId: string;
                consentVersionId: string;
              };
            };
          }) => {
            if (params.where.userId_consentVersionId) {
              const key = `${params.where.userId_consentVersionId.userId}_${params.where.userId_consentVersionId.consentVersionId}`;
              return inMemoryUserConsents.get(key) || null;
            }
            return null;
          },
        ),
        create: vi.fn(async (params: { data: any }) => {
          const id = `uc-record-${inMemoryUserConsents.size + 1}`;
          const record = { id, ...params.data };
          const key = `${params.data.userId}_${params.data.consentVersionId}`;
          inMemoryUserConsents.set(key, record);
          return record;
        }),
        update: vi.fn(async (params: { where: { id: string }; data: any }) => {
          for (const v of inMemoryUserConsents.values()) {
            if (v.id === params.where.id) {
              Object.assign(v, params.data);
              return v;
            }
          }
          return null;
        }),
      },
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

  it("1. GET /consents/current sin sesión retorna 401 UNAUTHENTICATED (RNF-SEC-01)", async () => {
    const res = await request(app.getHttpServer()).get("/consents/current");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("2. GET /consents/current con sesión de estudiante lista versiones vigentes con accepted=false (HU-AUTH-04/CA-01)", async () => {
    const res = await request(app.getHttpServer())
      .get("/consents/current")
      .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`]);

    expect(res.status).toBe(200);
    expect(res.body.data).toBeInstanceOf(Array);
    expect(res.body.data).toHaveLength(3);

    const general = res.body.data.find(
      (c: any) => c.code === ConsentCode.GENERAL_PRIVACY,
    );
    expect(general).toBeDefined();
    expect(general.version).toBe("1.0");
    expect(general.accepted).toBe(false);
    expect(general.acceptedAt).toBeNull();
    expect(general.requiredFor).toContain("ASSESSMENT");

    const llm = res.body.data.find(
      (c: any) => c.code === ConsentCode.LLM_LIMITS,
    );
    expect(llm.accepted).toBe(false);
  });

  it("3. GET /consents/me retorna resumen con todos los consentimientos pendientes (HU-AUTH-04/CA-03)", async () => {
    const res = await request(app.getHttpServer())
      .get("/consents/me")
      .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`]);

    expect(res.status).toBe(200);
    expect(res.body.data.generalAccepted).toBe(false);
    expect(res.body.data.llmAccepted).toBe(false);
    expect(res.body.data.qrSharingAccepted).toBe(false);
    expect(res.body.data.consents).toHaveLength(3);
  });

  it("4. POST /consents/accept sin token CSRF es rechazado con 403 (CM-SEC-002)", async () => {
    const res = await request(app.getHttpServer())
      .post("/consents/accept")
      .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`])
      .send({
        consentCode: ConsentCode.GENERAL_PRIVACY,
        version: "1.0",
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(res.body.error.message).toContain("MISSING_CSRF_COOKIE");
  });

  let originalAcceptedAt: string;

  it("5. POST /consents/accept con CSRF y payload válido registra consentimiento exitosamente (201) (RF-AUTH-06/CA-02, HU-AUTH-04/CA-02)", async () => {
    const res = await request(app.getHttpServer())
      .post("/consents/accept")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .set("Origin", "http://localhost:3000")
      .send({
        consentCode: ConsentCode.GENERAL_PRIVACY,
        version: "1.0",
      });

    expect(res.status).toBe(201);
    expect(res.body.data.consentCode).toBe(ConsentCode.GENERAL_PRIVACY);
    expect(res.body.data.version).toBe("1.0");
    expect(res.body.data.status).toBe(ConsentStatus.ACCEPTED);
    expect(res.body.data.acceptedAt).toBeDefined();

    originalAcceptedAt = res.body.data.acceptedAt;

    // Verificar registro en auditoría append-only
    const lastAudit = auditLog[auditLog.length - 1];
    expect(lastAudit.action).toBe("CONSENT_ACCEPTED");
    expect(lastAudit.actorId).toBe(studentId);
    expect(lastAudit.metadata.consentCode).toBe(ConsentCode.GENERAL_PRIVACY);
  });

  it("6. GET /consents/current y /consents/me reflejan inmediatamente la aceptación registrada (RF-AUTH-06/CA-02)", async () => {
    const resCurrent = await request(app.getHttpServer())
      .get("/consents/current")
      .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`]);

    expect(resCurrent.status).toBe(200);
    const general = resCurrent.body.data.find(
      (c: any) => c.code === ConsentCode.GENERAL_PRIVACY,
    );
    expect(general.accepted).toBe(true);
    expect(new Date(general.acceptedAt).toISOString()).toBe(
      new Date(originalAcceptedAt).toISOString(),
    );

    const resMe = await request(app.getHttpServer())
      .get("/consents/me")
      .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`]);

    expect(resMe.status).toBe(200);
    expect(resMe.body.data.generalAccepted).toBe(true);
    expect(resMe.body.data.llmAccepted).toBe(false);
  });

  it("7. Idempotencia: aceptar nuevamente la misma versión no altera la fecha histórica original (criterio de aceptación CM-IDN-009)", async () => {
    // Esperar unos milisegundos para garantizar diferencia temporal en caso de fallo
    await new Promise((resolve) => setTimeout(resolve, 50));

    const res = await request(app.getHttpServer())
      .post("/consents/accept")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .set("Origin", "http://localhost:3000")
      .send({
        consentCode: ConsentCode.GENERAL_PRIVACY,
        version: "1.0",
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe(ConsentStatus.ACCEPTED);
    // Debe preservar la fecha original histórica exactamente
    expect(new Date(res.body.data.acceptedAt).toISOString()).toBe(
      new Date(originalAcceptedAt).toISOString(),
    );
  });

  it("8. POST /consents/accept con versión inexistente retorna 404 RESOURCE_NOT_FOUND (DOC-22)", async () => {
    const res = await request(app.getHttpServer())
      .post("/consents/accept")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .set("Origin", "http://localhost:3000")
      .send({
        consentCode: ConsentCode.GENERAL_PRIVACY,
        version: "99.9",
      });

    expect(res.status).toBe(404);
  });
});
