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
  AuditAction,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";
import { generateCsrfToken } from "../src/common/security/cookies/cookie-security.js";
import { RequireConsent } from "../src/common/security/decorators/require-consent.decorator.js";

/**
 * Controlador de prueba para verificar cascadas de acceso tras revocación (CM-IDN-011)
 */
@Controller("test-revocation-cascades")
class TestRevocationCascadesController {
  @Get("evaluation")
  @RequireConsent(ConsentCode.GENERAL_PRIVACY)
  getEvaluation() {
    return { ok: true, module: "PHQ9_EVALUATION" };
  }

  @Get("copilot")
  @RequireConsent(ConsentCode.LLM_LIMITS)
  getCopilot() {
    return { ok: true, module: "AI_COPILOT" };
  }
}

describe("Consent Revocation HTTP API Integration (CM-IDN-011 / RF-AUTH-07, HU-AUTH-05, DEC-P03)", () => {
  let app: INestApplication;

  const studentId = "00000000-0000-4000-8000-000000000030";
  const studentToken = "student-revocation-token-32bytes-1";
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

    // 2. Inicializar usuario estudiante
    const pwHash = await hashPassword("Segura2026!Password");
    const studentUser = {
      id: studentId,
      email: "estudiante.revocation@unsch.edu.pe",
      fullName: "Estudiante Revocación Test",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    };
    inMemoryUsers.set(studentId, studentUser);

    const tokenHash = hashSessionToken(studentToken);
    inMemorySessions.set(tokenHash, {
      id: "session-revocation-1",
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
        findMany: vi.fn(async () =>
          Array.from(inMemoryConsentVersions.values()),
        ),
        findUnique: vi.fn(async ({ where }) => {
          if (where.code_version) {
            const key = `${where.code_version.code}_${where.code_version.version}`;
            return inMemoryConsentVersions.get(key) || null;
          }
          if (where.id) {
            for (const v of inMemoryConsentVersions.values()) {
              if (v.id === where.id) return v;
            }
          }
          return null;
        }),
      },
      userConsent: {
        findMany: vi.fn(async ({ where }) => {
          return Array.from(inMemoryUserConsents.values()).filter((uc) => {
            if (where.userId && uc.userId !== where.userId) return false;
            if (
              where.consentVersionId?.in &&
              !where.consentVersionId.in.includes(uc.consentVersionId)
            )
              return false;
            if (
              where.consentVersion?.code &&
              uc.consentVersion.code !== where.consentVersion.code
            )
              return false;
            return true;
          });
        }),
        findUnique: vi.fn(async ({ where }) => {
          if (where.id) return inMemoryUserConsents.get(where.id) || null;
          if (where.userId_consentVersionId) {
            const key = `${where.userId_consentVersionId.userId}_${where.userId_consentVersionId.consentVersionId}`;
            return inMemoryUserConsents.get(key) || null;
          }
          return null;
        }),
        create: vi.fn(async ({ data }) => {
          const id = `uc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const version = Array.from(inMemoryConsentVersions.values()).find(
            (v) => v.id === data.consentVersionId,
          );
          const record = {
            id,
            ...data,
            consentVersion: version,
            acceptedAt: data.acceptedAt || new Date(),
            revokedAt: null,
          };
          inMemoryUserConsents.set(
            `${data.userId}_${data.consentVersionId}`,
            record,
          );
          inMemoryUserConsents.set(id, record);
          return record;
        }),
        update: vi.fn(async ({ where, data }) => {
          let target = inMemoryUserConsents.get(where.id);
          if (target) {
            Object.assign(target, data);
            return target;
          }
          return null;
        }),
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
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestRevocationCascadesController],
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

  beforeEach(async () => {
    // Aceptar todos los consentimientos por defecto para iniciar en estado limpio
    inMemoryUserConsents.clear();
    auditLog.length = 0;

    for (const code of [
      ConsentCode.GENERAL_PRIVACY,
      ConsentCode.LLM_LIMITS,
      ConsentCode.QR_SHARING,
    ]) {
      const version = inMemoryConsentVersions.get(`${code}_1.0`);
      const id = `uc-${code.toLowerCase()}`;
      const record = {
        id,
        userId: studentId,
        consentVersionId: version.id,
        status: ConsentStatus.ACCEPTED,
        acceptedAt: new Date(),
        revokedAt: null,
        source: "WEB",
        ipHash: "testhash",
        consentVersion: version,
      };
      inMemoryUserConsents.set(`${studentId}_${version.id}`, record);
      inMemoryUserConsents.set(id, record);
    }
  });

  it("1. POST /consents/revoke revoca el consentimiento vigente e indica las funciones deshabilitadas (RF-AUTH-07/CA-01)", async () => {
    const res = await request(app.getHttpServer())
      .post("/consents/revoke")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        consentCode: ConsentCode.GENERAL_PRIVACY,
        reason: "Preferencia de privacidad estudiantil",
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      consentCode: ConsentCode.GENERAL_PRIVACY,
      status: ConsentStatus.REVOKED,
      disabledFeatures: expect.arrayContaining([
        "ASSESSMENT",
        "CLINICAL_SUMMARY",
      ]),
    });
    expect(res.body.data.message).toMatch(/revocado/i);
    expect(res.body.data.revokedAt).toBeDefined();

    // Verificación en BD en memoria
    const version = inMemoryConsentVersions.get(
      `${ConsentCode.GENERAL_PRIVACY}_1.0`,
    );
    const stored = inMemoryUserConsents.get(`${studentId}_${version.id}`);
    expect(stored.status).toBe(ConsentStatus.REVOKED);
    expect(stored.revokedAt).toBeDefined();
  });

  it("2. Al revocar consentimiento de QR, los pases activos quedan revocados en cascada (RF-AUTH-07/CA-02, HU-AUTH-05/CA-01)", async () => {
    const res = await request(app.getHttpServer())
      .post("/consents/revoke")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        consentCode: ConsentCode.QR_SHARING,
        reason: "Cita médica concluida",
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      consentCode: ConsentCode.QR_SHARING,
      status: ConsentStatus.REVOKED,
      disabledFeatures: expect.arrayContaining([
        "QR_PASS",
        "CLINICAL_REFERRAL",
      ]),
      affectedQrPassesCount: 1,
    });

    // Auditoría de cascada QR_PASS_REVOKED emitida
    const qrPassRevokedAudit = auditLog.find(
      (a) => a.action === AuditAction.QR_PASS_REVOKED,
    );
    expect(qrPassRevokedAudit).toBeDefined();
    expect(qrPassRevokedAudit.actorId).toBe(studentId);
  });

  it("3. La operación de revocación queda registrada en auditoría append-only (RF-AUTH-07/CA-03)", async () => {
    await request(app.getHttpServer())
      .post("/consents/revoke")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        consentCode: ConsentCode.LLM_LIMITS,
        reason: "No deseo interactuar con el copiloto IA",
      });

    const consentRevokedAudit = auditLog.find(
      (a) => a.action === AuditAction.CONSENT_REVOKED,
    );
    expect(consentRevokedAudit).toBeDefined();
    expect(consentRevokedAudit.actorId).toBe(studentId);
    expect(consentRevokedAudit.metadata).toMatchObject({
      consentCode: ConsentCode.LLM_LIMITS,
      reason: "No deseo interactuar con el copiloto IA",
      disabledFeatures: expect.arrayContaining([
        "ORIENTATION_LLM",
        "CHAT_COPILOT",
      ]),
    });
  });

  it("4. Cascada de control de acceso: endpoint protegido deniega inmediatamente con 422 CONSENT_REQUIRED tras revocar", async () => {
    // 4.1. Antes de revocar: acceso permitido
    const beforeRes = await request(app.getHttpServer())
      .get("/test-revocation-cascades/evaluation")
      .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`]);
    expect(beforeRes.status).toBe(200);
    expect(beforeRes.body.ok).toBe(true);

    // 4.2. Revocar GENERAL_PRIVACY
    await request(app.getHttpServer())
      .post("/consents/revoke")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ consentCode: ConsentCode.GENERAL_PRIVACY });

    // 4.3. Después de revocar: denegación inmediata HTTP 422
    const afterRes = await request(app.getHttpServer())
      .get("/test-revocation-cascades/evaluation")
      .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`]);
    expect(afterRes.status).toBe(422);
    expect(afterRes.body.error).toBeDefined();
    expect(afterRes.body.error.code).toBe(ApiErrorCode.CONSENT_REQUIRED);
    expect(afterRes.body.data.requiredConsents).toContain(
      ConsentCode.GENERAL_PRIVACY,
    );
  });

  it("5. Idempotencia: revocar un consentimiento ya revocado responde de forma consistente sin error", async () => {
    // Primera revocación
    const firstRes = await request(app.getHttpServer())
      .post("/consents/revoke")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ consentCode: ConsentCode.LLM_LIMITS });
    expect(firstRes.status).toBe(200);

    // Segunda revocación idéntica
    const secondRes = await request(app.getHttpServer())
      .post("/consents/revoke")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ consentCode: ConsentCode.LLM_LIMITS });
    expect(secondRes.status).toBe(200);
    expect(secondRes.body.data.status).toBe(ConsentStatus.REVOKED);
  });
});
