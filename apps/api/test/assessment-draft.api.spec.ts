import { describe, it, expect, beforeAll, afterAll } from "vitest";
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
  AssessmentStatus,
  CANONICAL_ASSESSMENT_DISCLAIMER,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";

describe("Assessment Draft and Fixed Versions API Integration (CM-EVA-001 / RF-EVAL-01, RF-RULE-07, HU-EVAL-01)", () => {
  let app: INestApplication;
  const validCsrfToken = "valid-csrf-token-assess-32bytes";

  const studentAId = "student-eva-a-1111";
  const studentAToken = "token-student-eva-a-32bytes-len";

  const studentNoConsentId = "student-eva-no-consent-2222";
  const studentNoConsentToken = "token-student-no-consent-32b";

  const studentBId = "student-eva-b-3333";
  const studentBToken = "token-student-eva-b-32bytes-len";

  const consentVersionId = "consent-privacy-v1";

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryConsents = new Map<string, any>();
  const inMemoryAssessments = new Map<string, any>();
  const inMemoryAudit = new Map<string, any>();

  beforeAll(async () => {
    const pwHash = await hashPassword("Segura2026!Password");

    inMemoryUsers.set(studentAId, {
      id: studentAId,
      email: "alumno.consentido@unsch.edu.pe",
      fullName: "Estudiante con Consentimiento",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });

    inMemorySessions.set(hashSessionToken(studentAToken), {
      id: "session-student-a",
      userId: studentAId,
      tokenHash: hashSessionToken(studentAToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(studentAId),
    });

    inMemoryUsers.set(studentNoConsentId, {
      id: studentNoConsentId,
      email: "alumno.sinconsentimiento@unsch.edu.pe",
      fullName: "Estudiante Sin Consentimiento",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });

    inMemorySessions.set(hashSessionToken(studentNoConsentToken), {
      id: "session-student-no-consent",
      userId: studentNoConsentId,
      tokenHash: hashSessionToken(studentNoConsentToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(studentNoConsentId),
    });

    inMemoryUsers.set(studentBId, {
      id: studentBId,
      email: "alumno.b@unsch.edu.pe",
      fullName: "Estudiante B",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });

    inMemorySessions.set(hashSessionToken(studentBToken), {
      id: "session-student-b",
      userId: studentBId,
      tokenHash: hashSessionToken(studentBToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(studentBId),
    });

    // Registrar consentimiento aceptado para Student A
    inMemoryConsents.set(`${studentAId}_${consentVersionId}`, {
      id: "consent-user-a",
      userId: studentAId,
      consentVersionId,
      status: "ACCEPTED",
      acceptedAt: new Date(),
    });

    const mockPrismaService: any = {
      $transaction: async (arg: any) => {
        if (Array.isArray(arg)) {
          return Promise.all(arg);
        }
        return arg(mockPrismaService);
      },
      user: {
        findUnique: ({ where }: any) => {
          if (where.id) return inMemoryUsers.get(where.id) || null;
          return null;
        },
      },
      session: {
        findUnique: ({ where }: any) => {
          const session = inMemorySessions.get(where.tokenHash);
          if (!session) return null;
          return {
            ...session,
            user: inMemoryUsers.get(session.userId),
          };
        },
        update: ({ where, data }: any) => {
          const session = inMemorySessions.get(where.tokenHash);
          if (session) {
            Object.assign(session, data);
            return session;
          }
          return null;
        },
      },
      consentVersion: {
        findFirst: async ({ where }: any) => {
          if (where.code === "GENERAL_PRIVACY" && where.status === "PUBLISHED") {
            return {
              id: consentVersionId,
              code: "GENERAL_PRIVACY",
              version: "1.0",
              title: "Consentimiento de Privacidad y Tratamiento de Datos",
              status: "PUBLISHED",
              effectiveFrom: new Date("2026-01-01"),
            };
          }
          return null;
        },
      },
      userConsent: {
        findFirst: async ({ where }: any) => {
          return inMemoryConsents.get(`${where.userId}_${where.consentVersionId}`) || null;
        },
      },
      clinicalInstrument: {
        findUnique: async ({ where }: any) => {
          if (where.code === "PHQ9") {
            return {
              id: "inst-phq9-uuid",
              code: "PHQ9",
              name: "Patient Health Questionnaire-9",
              category: "DEPRESSION",
              versions: [
                {
                  id: "ver-phq9-v1-uuid",
                  versionNumber: 1,
                  status: "PUBLISHED",
                },
              ],
              ruleConfigurations: [
                {
                  id: "rule-phq9-v1-uuid",
                  versionNumber: 1,
                  status: "PUBLISHED",
                },
              ],
            };
          }
          if (where.code === "GAD7") {
            return {
              id: "inst-gad7-uuid",
              code: "GAD7",
              name: "Generalized Anxiety Disorder-7",
              category: "ANXIETY",
              versions: [
                {
                  id: "ver-gad7-v1-uuid",
                  versionNumber: 1,
                  status: "PUBLISHED",
                },
              ],
              ruleConfigurations: [
                {
                  id: "rule-gad7-v1-uuid",
                  versionNumber: 1,
                  status: "PUBLISHED",
                },
              ],
            };
          }
          return null;
        },
      },
      assessment: {
        create: async ({ data }: any) => {
          const id = `assessment-${Date.now()}-${Math.random()}`;
          const instrumentsCreated = (data.instruments?.create || []).map((b: any) => ({
            id: `inst-bind-${Date.now()}-${Math.random()}`,
            assessmentId: id,
            ...b,
          }));
          const record = {
            id,
            userId: data.userId,
            status: data.status,
            revision: data.revision || 1,
            startedAt: new Date(),
            submittedAt: null,
            processedAt: null,
            discardedAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            instruments: instrumentsCreated,
            answers: [],
            results: [],
          };
          inMemoryAssessments.set(id, record);
          return record;
        },
        findUnique: async ({ where }: any) => {
          return inMemoryAssessments.get(where.id) || null;
        },
      },
      auditEvent: {
        create: async ({ data }: any) => {
          const id = `audit-${Date.now()}-${Math.random()}`;
          const event = { id, ...data, createdAt: new Date() };
          inMemoryAudit.set(id, event);
          return event;
        },
      },
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(express.json());
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe("Consentimiento Obligatorio Previo al Inicio (HU-EVAL-01/CA-02)", () => {
    it("1. Retorna 401 Unauthorized si se intenta crear borrador sin sesión", async () => {
      await request(app.getHttpServer())
        .post("/assessments/drafts")
        .send({})
        .expect(401);
    });

    it("2. Retorna 422 CONSENT_REQUIRED si el estudiante no tiene consentimiento vigente aceptado (HU-EVAL-01/CA-02)", async () => {
      const res = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentNoConsentToken}`, `${COOKIE_NAMES.CSRF}=${validCsrfToken}`])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({})
        .expect(422);

      expect(res.body.error.code).toBe("CONSENT_REQUIRED");
      expect(res.body.error.message).toContain("consentimiento informado vigente");
    });
  });

  describe("Creación de Borrador y Fijación de Versiones (RF-EVAL-01, RF-RULE-07, HU-EVAL-01/CA-01)", () => {
    let createdDraftId: string;

    it("3. Crea exitosamente borrador asociándolo al estudiante autenticado (RF-EVAL-01/CA-01)", async () => {
      const res = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`, `${COOKIE_NAMES.CSRF}=${validCsrfToken}`])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ instrumentCodes: ["PHQ9", "GAD7"] })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.userId).toBe(studentAId);
      expect(res.body.status).toBe(AssessmentStatus.DRAFT);
      expect(res.body.revision).toBe(1);
      expect(res.body.startedAt).toBeDefined();
      expect(res.body.disclaimer).toBe(CANONICAL_ASSESSMENT_DISCLAIMER); // RF-EVAL-01/CA-02

      createdDraftId = res.body.id;
    });

    it("4. Fija inmutablemente las versiones de instrumento y regla vigentes al inicio (RF-RULE-07/CA-01, CA-02)", async () => {
      const res = await request(app.getHttpServer())
        .get(`/assessments/drafts/${createdDraftId}`)
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentAToken}`)
        .expect(200);

      expect(res.body.fixedInstruments).toBeInstanceOf(Array);
      expect(res.body.fixedInstruments.length).toBe(2);

      const phq9Binding = res.body.fixedInstruments.find((i: any) => i.instrumentCode === "PHQ9");
      expect(phq9Binding).toBeDefined();
      expect(phq9Binding.instrumentVersionNumber).toBe(1);
      expect(phq9Binding.ruleVersionNumber).toBe(1);

      const gad7Binding = res.body.fixedInstruments.find((i: any) => i.instrumentCode === "GAD7");
      expect(gad7Binding).toBeDefined();
      expect(gad7Binding.instrumentVersionNumber).toBe(1);
      expect(gad7Binding.ruleVersionNumber).toBe(1);
    });

    it("5. Registra evento de auditoría ASSESSMENT_DRAFT_CREATED", async () => {
      const auditEvents = Array.from(inMemoryAudit.values());
      const draftAudit = auditEvents.find((e) => e.action === "ASSESSMENT_DRAFT_CREATED");

      expect(draftAudit).toBeDefined();
      expect(draftAudit.actorId).toBe(studentAId);
      expect(draftAudit.entityType).toBe("Assessment");
    });
  });

  describe("Control de Acceso y Salvaguarda Anti-IDOR (RF-EVAL-01, RNF-SEC-04)", () => {
    let studentADraftId: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`, `${COOKIE_NAMES.CSRF}=${validCsrfToken}`])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({})
        .expect(201);

      studentADraftId = res.body.id;
    });

    it("6. Retorna 404 si el borrador consultado no existe", async () => {
      await request(app.getHttpServer())
        .get("/assessments/drafts/draft-inexistente-uuid")
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentAToken}`)
        .expect(404);
    });

    it("7. Impide que Student B consulte el borrador privado de Student A (Anti-IDOR / 403 Forbidden)", async () => {
      const res = await request(app.getHttpServer())
        .get(`/assessments/drafts/${studentADraftId}`)
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentBToken}`)
        .expect(403);

      expect(res.body.error.message).toContain("OWNERSHIP_VIOLATION_IDOR");
    });

    it("8. El borrador permanece en DRAFT sin procesar puntajes ni QR prematuros si el estudiante abandona (RF-EVAL-01/CA-03)", async () => {
      const res = await request(app.getHttpServer())
        .get(`/assessments/drafts/${studentADraftId}`)
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentAToken}`)
        .expect(200);

      expect(res.body.status).toBe(AssessmentStatus.DRAFT);
      expect(res.body.submittedAt).toBeUndefined();
      expect(res.body.processedAt).toBeUndefined();
      expect(res.body.score).toBeUndefined();
    });
  });
});
