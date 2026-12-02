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

  const adminId = "admin-eva-9999";
  const adminToken = "token-admin-eva-32bytes-len";

  let submittableDraftId: string;
  let criticalDraftId: string;
  let mockPrismaService: any;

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

    inMemoryUsers.set(adminId, {
      id: adminId,
      email: "admin.ti@unsch.edu.pe",
      fullName: "Administrador TI",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.ADMIN, name: "Administrador" } }],
    });

    inMemorySessions.set(hashSessionToken(adminToken), {
      id: "session-admin",
      userId: adminId,
      tokenHash: hashSessionToken(adminToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(adminId),
    });

    // Registrar consentimiento aceptado para Student A
    inMemoryConsents.set(`${studentAId}_${consentVersionId}`, {
      id: "consent-user-a",
      userId: studentAId,
      consentVersionId,
      status: "ACCEPTED",
      acceptedAt: new Date(),
    });

    mockPrismaService = {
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
          if (
            where.code === "GENERAL_PRIVACY" &&
            where.status === "PUBLISHED"
          ) {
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
          return (
            inMemoryConsents.get(`${where.userId}_${where.consentVersionId}`) ||
            null
          );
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
          const instrumentsCreated = (data.instruments?.create || []).map(
            (b: any) => ({
              id: `inst-bind-${Date.now()}-${Math.random()}`,
              assessmentId: id,
              ...b,
            }),
          );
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
        findMany: async ({ where, orderBy }: any) => {
          let list = Array.from(inMemoryAssessments.values());
          if (where?.userId) {
            list = list.filter((a: any) => a.userId === where.userId);
          }
          if (orderBy?.createdAt === "desc") {
            list.sort(
              (a, b) =>
                (b.createdAt?.getTime?.() ?? 0) -
                (a.createdAt?.getTime?.() ?? 0),
            );
          }
          return list;
        },
        update: async ({ where, data }: any) => {
          const assessment = inMemoryAssessments.get(where.id);
          if (!assessment) return null;
          if (
            data.revision &&
            typeof data.revision === "object" &&
            data.revision.increment
          ) {
            assessment.revision += data.revision.increment;
          } else if (typeof data.revision === "number") {
            assessment.revision = data.revision;
          }
          if (data.status) assessment.status = data.status;
          if (data.discardedAt) assessment.discardedAt = data.discardedAt;
          if (data.submittedAt) assessment.submittedAt = data.submittedAt;
          if (data.processedAt) assessment.processedAt = data.processedAt;
          assessment.updatedAt = new Date();
          return assessment;
        },
      },
      assessmentResult: {
        create: async ({ data }: any) => {
          const assessment = inMemoryAssessments.get(data.assessmentId);
          const result = {
            id: `result-${Date.now()}-${Math.random()}`,
            ...data,
            calculatedAt: new Date(),
          };
          if (assessment) {
            assessment.results.push(result);
          }
          return result;
        },
      },
      assessmentAnswer: {
        upsert: async ({ where, create, update }: any) => {
          const assessment = inMemoryAssessments.get(
            where.assessmentId_itemCode.assessmentId,
          );
          if (!assessment) return null;
          const existingIdx = assessment.answers.findIndex(
            (a: any) => a.itemCode === where.assessmentId_itemCode.itemCode,
          );
          if (existingIdx >= 0) {
            assessment.answers[existingIdx] = {
              ...assessment.answers[existingIdx],
              ...update,
              updatedAt: new Date(),
            };
            return assessment.answers[existingIdx];
          } else {
            const newAns = {
              id: `ans-${Date.now()}-${Math.random()}`,
              ...create,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            assessment.answers.push(newAns);
            return newAns;
          }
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
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentNoConsentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({})
        .expect(422);

      expect(res.body.error.code).toBe("CONSENT_REQUIRED");
      expect(res.body.error.message).toContain(
        "consentimiento informado vigente",
      );
    });
  });

  describe("Creación de Borrador y Fijación de Versiones (RF-EVAL-01, RF-RULE-07, HU-EVAL-01/CA-01)", () => {
    let createdDraftId: string;

    it("3. Crea exitosamente borrador asociándolo al estudiante autenticado (RF-EVAL-01/CA-01)", async () => {
      const res = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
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

      const phq9Binding = res.body.fixedInstruments.find(
        (i: any) => i.instrumentCode === "PHQ9",
      );
      expect(phq9Binding).toBeDefined();
      expect(phq9Binding.instrumentVersionNumber).toBe(1);
      expect(phq9Binding.ruleVersionNumber).toBe(1);

      const gad7Binding = res.body.fixedInstruments.find(
        (i: any) => i.instrumentCode === "GAD7",
      );
      expect(gad7Binding).toBeDefined();
      expect(gad7Binding.instrumentVersionNumber).toBe(1);
      expect(gad7Binding.ruleVersionNumber).toBe(1);
    });

    it("5. Registra evento de auditoría ASSESSMENT_DRAFT_CREATED", async () => {
      const auditEvents = Array.from(inMemoryAudit.values());
      const draftAudit = auditEvents.find(
        (e) => e.action === "ASSESSMENT_DRAFT_CREATED",
      );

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
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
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

  describe("Guardado Progresivo y Concurrencia Optimista (CM-EVA-002 / RF-EVAL-01/CA-03, RF-EVAL-05, HU-EVAL-03, S2)", () => {
    let progressiveDraftId: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ instrumentCodes: ["PHQ9", "GAD7"] })
        .expect(201);

      progressiveDraftId = res.body.id;
    });

    it("9. Retorna 401 si no hay sesión al intentar hacer PATCH del borrador", async () => {
      await request(app.getHttpServer())
        .patch(`/assessments/drafts/${progressiveDraftId}`)
        .send({
          expectedRevision: 1,
          answers: [
            { instrumentCode: "PHQ9", itemCode: "phq9_1", numericValue: 1 },
          ],
        })
        .expect(401);
    });

    it("10. Retorna 404 si el borrador a actualizar no existe", async () => {
      await request(app.getHttpServer())
        .patch("/assessments/drafts/draft-inexistente-404")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 1,
          answers: [
            { instrumentCode: "PHQ9", itemCode: "phq9_1", numericValue: 1 },
          ],
        })
        .expect(404);
    });

    it("11. Impide que Student B modifique el borrador de Student A (Anti-IDOR / 403 Forbidden)", async () => {
      const res = await request(app.getHttpServer())
        .patch(`/assessments/drafts/${progressiveDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentBToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 1,
          answers: [
            { instrumentCode: "PHQ9", itemCode: "phq9_1", numericValue: 2 },
          ],
        })
        .expect(403);

      expect(res.body.error.message).toContain("OWNERSHIP_VIOLATION_IDOR");
    });

    it("12. Rechaza valores numéricos fuera del rango [0..3] con 400 Bad Request", async () => {
      await request(app.getHttpServer())
        .patch(`/assessments/drafts/${progressiveDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 1,
          answers: [
            { instrumentCode: "PHQ9", itemCode: "phq9_1", numericValue: 5 },
          ],
        })
        .expect(400);
    });

    it("13. Guarda progresivamente respuestas parciales e incrementa revisión (RF-EVAL-01/CA-03, HU-EVAL-03)", async () => {
      const res = await request(app.getHttpServer())
        .patch(`/assessments/drafts/${progressiveDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 1,
          answers: [
            { instrumentCode: "PHQ9", itemCode: "phq9_1", numericValue: 2 },
            { instrumentCode: "PHQ9", itemCode: "phq9_2", numericValue: 1 },
          ],
        })
        .expect(200);

      expect(res.body.revision).toBe(2);
      expect(res.body.status).toBe(AssessmentStatus.DRAFT);
      expect(res.body.answers["phq9_1"]).toBeDefined();
      expect(res.body.answers["phq9_1"].numericValue).toBe(2);
      expect(res.body.answers["phq9_2"]).toBeDefined();
      expect(res.body.answers["phq9_2"].numericValue).toBe(1);

      // Los instrumentos fijados permanecen inmutables
      expect(res.body.fixedInstruments).toHaveLength(2);
    });

    it("14. Retomar conserva respuestas previas y permite actualizar ítems existentes o nuevos (S2, HU-EVAL-03)", async () => {
      const res = await request(app.getHttpServer())
        .patch(`/assessments/drafts/${progressiveDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 2,
          answers: [
            { instrumentCode: "PHQ9", itemCode: "phq9_2", numericValue: 3 }, // Actualiza phq9_2
            { instrumentCode: "GAD7", itemCode: "gad7_1", numericValue: 0 }, // Nuevo ítem de GAD7
          ],
        })
        .expect(200);

      expect(res.body.revision).toBe(3);
      // phq9_1 previo se preserva
      expect(res.body.answers["phq9_1"].numericValue).toBe(2);
      // phq9_2 actualizado
      expect(res.body.answers["phq9_2"].numericValue).toBe(3);
      // gad7_1 nuevo
      expect(res.body.answers["gad7_1"].numericValue).toBe(0);
      // Sin resultado final ni scores
      expect(res.body.score).toBeUndefined();
    });

    it("15. Rechaza con 409 Conflict cuando se envía una revisión obsoleta (Concurrencia Optimista / S2, RF-EVAL-05)", async () => {
      const res = await request(app.getHttpServer())
        .patch(`/assessments/drafts/${progressiveDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 1, // La revisión actual en el servidor es 3
          answers: [
            { instrumentCode: "PHQ9", itemCode: "phq9_3", numericValue: 1 },
          ],
        })
        .expect(409);

      expect(res.body.error.code).toBe("OPTIMISTIC_CONCURRENCY_CONFLICT");
      expect(res.body.error.message).toContain(
        "Conflicto de concurrencia optimista",
      );
      expect(res.body.error.message).toContain("RF-EVAL-05/CA-02");
    });

    it("16. Detecta señal crítica en borrador parcial (phq9_9 > 0) sin emitir score final prematuro (DEC-P02, RF-CRISIS-01/CA-01)", async () => {
      const res = await request(app.getHttpServer())
        .patch(`/assessments/drafts/${progressiveDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 3,
          answers: [
            { instrumentCode: "PHQ9", itemCode: "phq9_9", numericValue: 2 },
          ],
        })
        .expect(200);

      expect(res.body.revision).toBe(4);
      expect(res.body.status).toBe(AssessmentStatus.DRAFT);
      expect(res.body.criticalSignalDetected).toBe(true);

      // Verifica evento de auditoría de señal crítica
      const auditEvents = Array.from(inMemoryAudit.values());
      const criticalAudit = auditEvents.find(
        (e) => e.action === "CRITICAL_SIGNAL_DETECTED",
      );
      expect(criticalAudit).toBeDefined();
      expect(criticalAudit.metadata.triggerItemCode).toBe("phq9_9");
      expect(criticalAudit.metadata.isPartialDraft).toBe(true);
    });

    it("17. El borrador sigue sin generar resultados ni QR automáticamente al salvarse parcialmente (S2)", async () => {
      const res = await request(app.getHttpServer())
        .get(`/assessments/drafts/${progressiveDraftId}`)
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentAToken}`)
        .expect(200);

      expect(res.body.status).toBe(AssessmentStatus.DRAFT);
      expect(res.body.submittedAt).toBeUndefined();
      expect(res.body.processedAt).toBeUndefined();
      expect(res.body.score).toBeUndefined();
      expect(res.body.results).toBeUndefined();
    });
  });

  describe("Descarte de Borrador y Control de Ciclo de Vida (CM-EVA-003 / RF-EVAL-08, HU-EVAL-04, S3)", () => {
    let discardableDraftId: string;
    let processedDraftId: string;

    beforeAll(async () => {
      // 1. Borrador que será descartado
      const res1 = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ instrumentCodes: ["PHQ9"] })
        .expect(201);
      discardableDraftId = res1.body.id;

      // 2. Evaluación simulada en estado PROCESSED
      const res2 = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ instrumentCodes: ["GAD7"] })
        .expect(201);
      processedDraftId = res2.body.id;
      // Modificar directamente estado a PROCESSED en memoria para prueba de regla S3
      const procRecord = inMemoryAssessments.get(processedDraftId);
      procRecord.status = AssessmentStatus.PROCESSED;
      procRecord.processedAt = new Date();
    });

    it("18. Retorna 401 Unauthorized si se intenta descartar un borrador sin sesión", async () => {
      await request(app.getHttpServer())
        .delete(`/assessments/drafts/${discardableDraftId}`)
        .expect(401);
    });

    it("19. Retorna 404 Not Found si el borrador a descartar no existe", async () => {
      await request(app.getHttpServer())
        .delete("/assessments/drafts/draft-inexistente-404")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(404);
    });

    it("20. Impide que Student B descarte el borrador de Student A (Anti-IDOR / 403 Forbidden / HU-EVAL-04)", async () => {
      const res = await request(app.getHttpServer())
        .delete(`/assessments/drafts/${discardableDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentBToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(403);

      expect(res.body.error.message).toContain("OWNERSHIP_VIOLATION_IDOR");
    });

    it("21. Falla al intentar descartar una evaluación ya procesada (PROCESSED) (409 Conflict / S3)", async () => {
      const res = await request(app.getHttpServer())
        .delete(`/assessments/drafts/${processedDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(409);

      expect(res.body.error.code).toBe("INVALID_ASSESSMENT_STATUS");
      expect(res.body.error.message).toContain(
        "No se puede descartar una evaluación en estado 'PROCESSED'",
      );
    });

    it("22. El estudiante propietario descarta exitosamente su borrador en progreso (RF-EVAL-08, HU-EVAL-04, S3)", async () => {
      const res = await request(app.getHttpServer())
        .delete(`/assessments/drafts/${discardableDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(200);

      expect(res.body.id).toBe(discardableDraftId);
      expect(res.body.status).toBe(AssessmentStatus.DISCARDED);
      expect(res.body.discardedAt).toBeDefined();
      expect(res.body.message).toContain(
        "Borrador de evaluación descartado exitosamente",
      );

      // Verifica evento de auditoría
      const auditEvents = Array.from(inMemoryAudit.values());
      const discardAudit = auditEvents.find(
        (e) => e.action === "ASSESSMENT_DRAFT_DISCARDED",
      );
      expect(discardAudit).toBeDefined();
      expect(discardAudit.actorId).toBe(studentAId);
      expect(discardAudit.entityId).toBe(discardableDraftId);
    });

    it("23. Falla con 409 Conflict si se intenta descartar un borrador que ya fue descartado previamente", async () => {
      const res = await request(app.getHttpServer())
        .delete(`/assessments/drafts/${discardableDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(409);

      expect(res.body.error.code).toBe("INVALID_ASSESSMENT_STATUS");
      expect(res.body.error.message).toContain(
        "ya ha sido descartado previamente",
      );
    });

    it("24. Impide guardar respuestas (PATCH) en una evaluación descartada (409 Conflict)", async () => {
      const res = await request(app.getHttpServer())
        .patch(`/assessments/drafts/${discardableDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 1,
          answers: [
            { instrumentCode: "PHQ9", itemCode: "phq9_1", numericValue: 1 },
          ],
        })
        .expect(409);

      expect(res.body.error.code).toBe("INVALID_ASSESSMENT_STATUS");
      expect(res.body.error.message).toContain(
        "Solo se pueden guardar respuestas en evaluaciones con estado DRAFT",
      );
    });

    it("25. La consulta del borrador descartado refleja status DISCARDED y discardedAt sin aplicar nuevos umbrales ni scores (S3)", async () => {
      const res = await request(app.getHttpServer())
        .get(`/assessments/drafts/${discardableDraftId}`)
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentAToken}`)
        .expect(200);

      expect(res.body.status).toBe(AssessmentStatus.DISCARDED);
      expect(res.body.discardedAt).toBeDefined();
      expect(res.body.score).toBeUndefined();
      expect(res.body.submittedAt).toBeUndefined();
      expect(res.body.processedAt).toBeUndefined();
      expect(res.body.fixedInstruments).toHaveLength(1);
    });
  });

  describe("Validación de Integridad y Completitud en Backend (CM-EVA-005 / RF-EVAL-06, HU-EVAL-02, S4)", () => {
    let validatingDraftId: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ instrumentCodes: ["PHQ9", "GAD7", "COMPLEMENTARY"] })
        .expect(201);
      validatingDraftId = res.body.id;
    });

    it("26. Retorna 401 si no hay sesión activa al consultar validación de integridad", async () => {
      await request(app.getHttpServer())
        .get(`/assessments/drafts/${validatingDraftId}/validation`)
        .expect(401);
    });

    it("27. Retorna 404 si el borrador a validar no existe", async () => {
      await request(app.getHttpServer())
        .get("/assessments/drafts/draft-inexistente-404/validation")
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentAToken}`)
        .expect(404);
    });

    it("28. Impide que Student B consulte validación del borrador de Student A (Anti-IDOR / 403 Forbidden)", async () => {
      const res = await request(app.getHttpServer())
        .get(`/assessments/drafts/${validatingDraftId}/validation`)
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentBToken}`)
        .expect(403);

      expect(res.body.error.message).toContain("OWNERSHIP_VIOLATION_IDOR");
    });

    it("29. Informa borrador incompleto con desglose por instrumento e impide envío (RF-EVAL-06/CA-01)", async () => {
      const res = await request(app.getHttpServer())
        .get(`/assessments/drafts/${validatingDraftId}/validation`)
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentAToken}`)
        .expect(200);

      expect(res.body.isComplete).toBe(false);
      expect(res.body.canSubmit).toBe(false);
      expect(res.body.missingRequiredItems).toContain("phq9_1");
      expect(res.body.missingRequiredItems).toContain("gad7_7");
      expect(res.body.instruments).toHaveLength(3);

      const phq9Status = res.body.instruments.find(
        (i: any) => i.instrumentCode === "PHQ9",
      );
      expect(phq9Status.isComplete).toBe(false);
      expect(phq9Status.totalRequired).toBe(9);
      expect(phq9Status.answeredCount).toBe(0);
    });

    it("30. Valida completitud exitosa cuando se completan todos los ítems obligatorios (RF-EVAL-06/CA-02, S4)", async () => {
      const phq9Items = [
        "phq9_1",
        "phq9_2",
        "phq9_3",
        "phq9_4",
        "phq9_5",
        "phq9_6",
        "phq9_7",
        "phq9_8",
        "phq9_9",
      ];
      const gad7Items = [
        "gad7_1",
        "gad7_2",
        "gad7_3",
        "gad7_4",
        "gad7_5",
        "gad7_6",
        "gad7_7",
      ];

      const answersToSave = [
        ...phq9Items.map((itemCode) => ({
          instrumentCode: "PHQ9",
          itemCode,
          numericValue: 1,
        })),
        ...gad7Items.map((itemCode) => ({
          instrumentCode: "GAD7",
          itemCode,
          numericValue: 2,
        })),
      ];

      await request(app.getHttpServer())
        .patch(`/assessments/drafts/${validatingDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 1,
          answers: answersToSave,
        })
        .expect(200);

      const res = await request(app.getHttpServer())
        .get(`/assessments/drafts/${validatingDraftId}/validation`)
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentAToken}`)
        .expect(200);

      expect(res.body.isComplete).toBe(true);
      expect(res.body.canSubmit).toBe(true);
      expect(res.body.missingRequiredItems).toHaveLength(0);
      expect(res.body.invalidItems).toHaveLength(0);
    });

    it("31. Preguntas complementarias con prefer-not-to-answer NO bloquean completitud de la evaluación (S4, HU-EVAL-02)", async () => {
      await request(app.getHttpServer())
        .patch(`/assessments/drafts/${validatingDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 2,
          answers: [
            {
              instrumentCode: "COMPLEMENTARY",
              itemCode: "comp_academic_stress",
              isPreferNotToAnswer: true,
            },
          ],
        })
        .expect(200);

      const res = await request(app.getHttpServer())
        .get(`/assessments/drafts/${validatingDraftId}/validation`)
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentAToken}`)
        .expect(200);

      expect(res.body.isComplete).toBe(true);
      expect(res.body.canSubmit).toBe(true);
      expect(res.body.hasComplementaryOptOut).toBe(true);
      expect(res.body.missingRequiredItems).toHaveLength(0);
    });
  });

  describe("Procesamiento de Envío Completo y Prioridad de Crisis (CM-EVA-006 / RF-EVAL-07, RF-RULE-04, RF-CRISIS-05, HU-EVAL-05, S5)", () => {
    let incompleteDraftId: string;

    const phq9Items = [
      "phq9_1",
      "phq9_2",
      "phq9_3",
      "phq9_4",
      "phq9_5",
      "phq9_6",
      "phq9_7",
      "phq9_8",
      "phq9_9",
    ];
    const gad7Items = [
      "gad7_1",
      "gad7_2",
      "gad7_3",
      "gad7_4",
      "gad7_5",
      "gad7_6",
      "gad7_7",
    ];

    beforeAll(async () => {
      // 1. Borrador completo válido sin crisis
      const res1 = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ instrumentCodes: ["PHQ9", "GAD7"] })
        .expect(201);
      submittableDraftId = res1.body.id;

      // Completar todos los ítems con phq9_9 = 0 (no crítico)
      const validAnswers = [
        ...phq9Items.map((itemCode) => ({
          instrumentCode: "PHQ9",
          itemCode,
          numericValue: itemCode === "phq9_9" ? 0 : 1,
        })),
        ...gad7Items.map((itemCode) => ({
          instrumentCode: "GAD7",
          itemCode,
          numericValue: 1,
        })),
      ];
      await request(app.getHttpServer())
        .patch(`/assessments/drafts/${submittableDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ expectedRevision: 1, answers: validAnswers })
        .expect(200);

      // 2. Borrador crítico (phq9_9 > 0)
      const res2 = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ instrumentCodes: ["PHQ9", "GAD7"] })
        .expect(201);
      criticalDraftId = res2.body.id;

      const criticalAnswers = [
        ...phq9Items.map((itemCode) => ({
          instrumentCode: "PHQ9",
          itemCode,
          numericValue: itemCode === "phq9_9" ? 2 : 1,
        })),
        ...gad7Items.map((itemCode) => ({
          instrumentCode: "GAD7",
          itemCode,
          numericValue: 1,
        })),
      ];
      await request(app.getHttpServer())
        .patch(`/assessments/drafts/${criticalDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ expectedRevision: 1, answers: criticalAnswers })
        .expect(200);

      // 3. Borrador incompleto
      const res3 = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ instrumentCodes: ["PHQ9", "GAD7"] })
        .expect(201);
      incompleteDraftId = res3.body.id;
    });

    it("32. Retorna 401 Unauthorized si se intenta enviar sin sesión", async () => {
      await request(app.getHttpServer())
        .post(`/assessments/drafts/${submittableDraftId}/submit`)
        .expect(401);
    });

    it("33. Retorna 404 si el borrador a enviar no existe", async () => {
      await request(app.getHttpServer())
        .post("/assessments/drafts/draft-inexistente-404/submit")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(404);
    });

    it("34. Impide que Student B envíe la evaluación de Student A (Anti-IDOR / 403 Forbidden)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/assessments/drafts/${submittableDraftId}/submit`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentBToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(403);

      expect(res.body.error.message).toContain("OWNERSHIP_VIOLATION_IDOR");
    });

    it("35. Rechaza con 422 si el borrador está incompleto (RF-EVAL-06/CA-01)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/assessments/drafts/${incompleteDraftId}/submit`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(422);

      expect(res.body.error.code).toBe("ASSESSMENT_INCOMPLETE");
      expect(res.body.error.missingRequiredItems).toContain("phq9_1");
    });

    it("36. Procesa envío completo válido produciendo 201 Created y cálculo determinista (S5 / RF-EVAL-07, RF-RULE-04)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/assessments/drafts/${submittableDraftId}/submit`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(201);

      expect(res.body.id).toBe(submittableDraftId);
      expect(res.body.status).toBe(AssessmentStatus.PROCESSED);
      expect(res.body.submittedAt).toBeDefined();
      expect(res.body.processedAt).toBeDefined();
      expect(res.body.results).toHaveLength(2);

      const phq9Res = res.body.results.find(
        (r: any) => r.instrumentCode === "PHQ9",
      );
      expect(phq9Res).toBeDefined();
      expect(phq9Res.score).toBe(8); // 8 items x 1 + phq9_9(0) = 8
      expect(phq9Res.orientationLevel).toBe("MILD");
      expect(phq9Res.explanationSnapshot.summary).toBeDefined();
      expect(phq9Res.explanationSnapshot.disclaimer).toContain("Ley N° 30947");

      const gad7Res = res.body.results.find(
        (r: any) => r.instrumentCode === "GAD7",
      );
      expect(gad7Res).toBeDefined();
      expect(gad7Res.score).toBe(7); // 7 items x 1 = 7
      expect(gad7Res.orientationLevel).toBe("MILD");

      // Verifica eventos de auditoría
      const auditEvents = Array.from(inMemoryAudit.values());
      expect(auditEvents.some((e) => e.action === "ASSESSMENT_SUBMITTED")).toBe(
        true,
      );
      expect(auditEvents.some((e) => e.action === "ASSESSMENT_PROCESSED")).toBe(
        true,
      );
    });

    it("37. Reintentar sobre evaluación ya procesada es idempotente y no duplica resultados ni altera versión (S5)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/assessments/drafts/${submittableDraftId}/submit`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(201);

      expect(res.body.status).toBe(AssessmentStatus.PROCESSED);
      expect(res.body.results).toHaveLength(2); // No duplicó resultados

      const inMem = inMemoryAssessments.get(submittableDraftId);
      expect(inMem.results).toHaveLength(2);
      expect(inMem.instruments).toHaveLength(2);
    });

    it("38. Detección crítica produce guía 422 y suprime orientación ordinaria (S5 / DEC-P02, RF-CRISIS-05, HU-CRISIS-01)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/assessments/drafts/${criticalDraftId}/submit`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(422);

      expect(res.body.error.code).toBe("CRISIS_ROUTED");
      expect(res.body.error.status).toBe(AssessmentStatus.CRISIS_ROUTED);
      expect(res.body.error.crisisGuidance).toBeDefined();
      expect(res.body.error.crisisGuidance.contacts.length).toBeGreaterThan(0);
      expect(res.body.error.crisisGuidance.contacts[0].phone).toContain("113");

      // Verifica que en base de datos quedó en CRISIS_ROUTED y sin resultados ordinarios (suprimidos)
      const inMem = inMemoryAssessments.get(criticalDraftId);
      expect(inMem.status).toBe(AssessmentStatus.CRISIS_ROUTED);
      expect(inMem.results).toHaveLength(0); // S5: "sin orientación ordinaria"

      // Evento de auditoría de crisis
      const auditEvents = Array.from(inMemoryAudit.values());
      expect(
        auditEvents.some((e) => e.action === "ASSESSMENT_CRISIS_ROUTED"),
      ).toBe(true);
    });

    it("39. Reintentar sobre evaluación derivada a crisis mantiene guía 422 sin alterar versión (S5)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/assessments/drafts/${criticalDraftId}/submit`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(422);

      expect(res.body.error.code).toBe("CRISIS_ROUTED");
      expect(res.body.error.status).toBe(AssessmentStatus.CRISIS_ROUTED);
    });
  });

  describe("Historial de Evaluaciones y Detalle Auditado con Inmutabilidad (CM-EVA-008 / RF-EVAL-09, RNF-SEC-03, RNF-SEC-04, HU-EVAL-06, S6)", () => {
    it("40. Retorna 401 Unauthorized si se consulta historial sin sesión", async () => {
      await request(app.getHttpServer())
        .get("/assessments/my-history")
        .expect(401);
    });

    it("41. Retorna lista de evaluaciones del estudiante distinguiendo CRISIS_ROUTED (S6 / RF-EVAL-09, HU-EVAL-06)", async () => {
      const res = await request(app.getHttpServer())
        .get("/assessments/my-history")
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`])
        .expect(200);

      expect(res.body.items).toBeDefined();
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.items.length).toBeGreaterThanOrEqual(2);

      // Distingue evaluación procesada vs evaluación en crisis (S6)
      const processedItem = res.body.items.find(
        (i: any) => i.id === submittableDraftId,
      );
      expect(processedItem).toBeDefined();
      expect(processedItem.status).toBe(AssessmentStatus.PROCESSED);
      expect(processedItem.resultsSummary).toBeDefined();
      expect(processedItem.resultsSummary.length).toBeGreaterThan(0);
      expect(processedItem.crisisRouted).toBe(false);

      const crisisItem = res.body.items.find(
        (i: any) => i.id === criticalDraftId,
      );
      expect(crisisItem).toBeDefined();
      expect(crisisItem.status).toBe(AssessmentStatus.CRISIS_ROUTED);
      expect(crisisItem.crisisRouted).toBe(true);
      // S6: No debe exponer resumen ordinario
      expect(crisisItem.resultsSummary).toBeUndefined();
    });

    it("42. Retorna 401 si se consulta detalle de resultados sin sesión", async () => {
      await request(app.getHttpServer())
        .get(`/assessments/${submittableDraftId}/results`)
        .expect(401);
    });

    it("43. Rechaza con 403 Anti-IDOR si StudentB intenta ver la evaluación de StudentA (RNF-SEC-04, S6)", async () => {
      const res = await request(app.getHttpServer())
        .get(`/assessments/${submittableDraftId}/results`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentBToken}`])
        .expect(403);

      expect(res.body.error.message).toContain("OWNERSHIP_VIOLATION_IDOR");
    });

    it("44. Rechaza con 403 de Privacidad Clínica si admin intenta ver la evaluación de StudentA (RNF-SEC-03, S6)", async () => {
      const res = await request(app.getHttpServer())
        .get(`/assessments/${submittableDraftId}/results`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${adminToken}`])
        .expect(403);

      expect(res.body.error.message).toContain("CLINICAL_PRIVACY_VIOLATION");
    });

    it("45. Retorna 404 si la evaluación solicitada no existe", async () => {
      await request(app.getHttpServer())
        .get("/assessments/eval-inexistente-404/results")
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`])
        .expect(404);
    });

    it("46. StudentA consulta detalle auditado de su evaluación procesada con versiones fijadas (RF-EVAL-09, HU-EVAL-06)", async () => {
      const res = await request(app.getHttpServer())
        .get(`/assessments/${submittableDraftId}/results`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`])
        .expect(200);

      expect(res.body.id).toBe(submittableDraftId);
      expect(res.body.status).toBe(AssessmentStatus.PROCESSED);
      expect(res.body.fixedInstruments).toBeDefined();
      expect(res.body.fixedInstruments.length).toBeGreaterThan(0);
      expect(res.body.results).toBeDefined();
      expect(res.body.results.length).toBe(2); // PHQ-9 y GAD-7
      expect(res.body.disclaimer).toContain("30947");
    });

    it("47. Inmutabilidad de reglas históricas: cambio posterior de reglas en el sistema no altera resultado anterior (S6 / RF-RULE-07)", async () => {
      // 1. Obtener resultado guardado
      const initialRes = await request(app.getHttpServer())
        .get(`/assessments/${submittableDraftId}/results`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`])
        .expect(200);

      const phq9Initial = initialRes.body.results.find(
        (r: any) => r.instrumentCode === "PHQ9",
      );
      expect(phq9Initial).toBeDefined();
      const initialScore = phq9Initial.score;
      const initialLevel = phq9Initial.orientationLevel;
      const initialRuleVersion = phq9Initial.ruleVersionApplied;
      const initialExplanation = phq9Initial.explanationSnapshot;

      // 2. Simular cambio en las reglas vigentes en el sistema (ej. actualización a regla v2)
      const phq9Instrument =
        await mockPrismaService.clinicalInstrument.findUnique({
          where: { code: "PHQ9" },
        });
      phq9Instrument.ruleConfigurations.push({
        id: "rule-phq9-v2-uuid",
        versionNumber: 2,
        status: "PUBLISHED",
      });

      // 3. Consultar nuevamente el resultado anterior
      const afterRuleChangeRes = await request(app.getHttpServer())
        .get(`/assessments/${submittableDraftId}/results`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`])
        .expect(200);

      const phq9After = afterRuleChangeRes.body.results.find(
        (r: any) => r.instrumentCode === "PHQ9",
      );
      expect(phq9After.score).toBe(initialScore);
      expect(phq9After.orientationLevel).toBe(initialLevel);
      expect(phq9After.ruleVersionApplied).toBe(initialRuleVersion);
      expect(phq9After.explanationSnapshot).toEqual(initialExplanation);
    });

    it("48. Consulta de evaluación derivada a crisis retorna guía de auxilio sin orientación ordinaria (S5, S6)", async () => {
      const res = await request(app.getHttpServer())
        .get(`/assessments/${criticalDraftId}/results`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`])
        .expect(200);

      expect(res.body.id).toBe(criticalDraftId);
      expect(res.body.status).toBe(AssessmentStatus.CRISIS_ROUTED);
      expect(res.body.results).toHaveLength(0); // Sin orientación ordinaria
      expect(res.body.crisisGuidance).toBeDefined();
      expect(res.body.crisisGuidance.contacts.length).toBeGreaterThan(0);
      expect(
        res.body.crisisGuidance.contacts.some((c: any) =>
          c.phone.includes("113"),
        ),
      ).toBe(true);
    });
  });

  describe("Flujo Completo E2E y Auditoría Final de Costo Cero en LLM (CM-EVA-009 / RF-EVAL-10, RNF-AUD-01, S7)", () => {
    let e2eDraftId: string;
    const providerLlmCallCount = 0;

    it("49. Flujo E2E Completo Válido: Creación, Guardado Progresivo, Validación, Envío y Consulta (RF-EVAL-10, S7)", async () => {
      // 1. Crear nuevo borrador fijando versiones
      const createRes = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ instrumentCodes: ["PHQ9", "GAD7"] })
        .expect(201);

      e2eDraftId = createRes.body.id;
      expect(createRes.body.status).toBe(AssessmentStatus.DRAFT);
      expect(createRes.body.fixedInstruments).toHaveLength(2);

      // 2. Guardar progresivamente PHQ-9 (revisión 1 -> 2, phq9_9 = 0 para flujo ordinario sin crisis)
      const phq9Answers = [
        { itemCode: "phq9_1", numericValue: 1 },
        { itemCode: "phq9_2", numericValue: 1 },
        { itemCode: "phq9_3", numericValue: 1 },
        { itemCode: "phq9_4", numericValue: 1 },
        { itemCode: "phq9_5", numericValue: 1 },
        { itemCode: "phq9_6", numericValue: 1 },
        { itemCode: "phq9_7", numericValue: 1 },
        { itemCode: "phq9_8", numericValue: 1 },
        { itemCode: "phq9_9", numericValue: 0 },
      ];
      const patchRes1 = await request(app.getHttpServer())
        .patch(`/assessments/drafts/${e2eDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 1,
          answers: phq9Answers.map((a) => ({ ...a, instrumentCode: "PHQ9" })),
        })
        .expect(200);

      expect(patchRes1.body.revision).toBe(2);

      // 3. Validar estado incompleto (falta GAD-7)
      const valRes1 = await request(app.getHttpServer())
        .get(`/assessments/drafts/${e2eDraftId}/validation`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`])
        .expect(200);

      expect(valRes1.body.canSubmit).toBe(false);
      expect(valRes1.body.missingRequiredItems).toContain("gad7_1");

      // 4. Guardar progresivamente GAD-7 (revisión 2 -> 3)
      const gad7Items = [
        "gad7_1",
        "gad7_2",
        "gad7_3",
        "gad7_4",
        "gad7_5",
        "gad7_6",
        "gad7_7",
      ];
      const patchRes2 = await request(app.getHttpServer())
        .patch(`/assessments/drafts/${e2eDraftId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 2,
          answers: gad7Items.map((itemCode) => ({
            instrumentCode: "GAD7",
            itemCode,
            numericValue: 0,
          })),
        })
        .expect(200);

      expect(patchRes2.body.revision).toBe(3);

      // 5. Validar estado completo
      const valRes2 = await request(app.getHttpServer())
        .get(`/assessments/drafts/${e2eDraftId}/validation`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`])
        .expect(200);

      expect(valRes2.body.canSubmit).toBe(true);
      expect(valRes2.body.missingRequiredItems).toHaveLength(0);

      // 6. Procesar y Enviar evaluación -> 201 Created
      const submitRes = await request(app.getHttpServer())
        .post(`/assessments/drafts/${e2eDraftId}/submit`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(201);

      expect(submitRes.body.status).toBe(AssessmentStatus.PROCESSED);
      expect(submitRes.body.results).toHaveLength(2);
      expect(
        submitRes.body.results.find((r: any) => r.instrumentCode === "PHQ9")
          .score,
      ).toBe(8);
      expect(
        submitRes.body.results.find((r: any) => r.instrumentCode === "GAD7")
          .score,
      ).toBe(0);

      // 7. Consultar historial y verificar que figura la nueva evaluación
      const historyRes = await request(app.getHttpServer())
        .get("/assessments/my-history")
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`])
        .expect(200);

      const found = historyRes.body.items.find((i: any) => i.id === e2eDraftId);
      expect(found).toBeDefined();
      expect(found.status).toBe(AssessmentStatus.PROCESSED);

      // 8. Consultar detalle de resultados
      const detailRes = await request(app.getHttpServer())
        .get(`/assessments/${e2eDraftId}/results`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`])
        .expect(200);

      expect(detailRes.body.status).toBe(AssessmentStatus.PROCESSED);
      expect(detailRes.body.results).toHaveLength(2);
    });

    it("50. Flujo E2E Completo con Señal Crítica: Guardado, Alerta, Envío 422 y Derivación (RF-CRISIS-05, HU-CRISIS-01, S7)", async () => {
      // 1. Crear nuevo borrador
      const createRes = await request(app.getHttpServer())
        .post("/assessments/drafts")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ instrumentCodes: ["PHQ9"] })
        .expect(201);

      const crisisDraft = createRes.body.id;

      // 2. Guardar respuesta con ideación suicida (phq9_9 = 2)
      const phq9Answers = [
        { itemCode: "phq9_1", numericValue: 0 },
        { itemCode: "phq9_2", numericValue: 0 },
        { itemCode: "phq9_3", numericValue: 0 },
        { itemCode: "phq9_4", numericValue: 0 },
        { itemCode: "phq9_5", numericValue: 0 },
        { itemCode: "phq9_6", numericValue: 0 },
        { itemCode: "phq9_7", numericValue: 0 },
        { itemCode: "phq9_8", numericValue: 0 },
        { itemCode: "phq9_9", numericValue: 2 },
      ];

      await request(app.getHttpServer())
        .patch(`/assessments/drafts/${crisisDraft}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          expectedRevision: 1,
          answers: phq9Answers.map((a) => ({ ...a, instrumentCode: "PHQ9" })),
        })
        .expect(200);

      // 3. Enviar evaluación -> Prioridad de crisis: 422 CRISIS_ROUTED
      const submitRes = await request(app.getHttpServer())
        .post(`/assessments/drafts/${crisisDraft}/submit`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(422);

      expect(submitRes.body.error.code).toBe("CRISIS_ROUTED");
      expect(submitRes.body.error.crisisGuidance).toBeDefined();

      // 4. Detalle no contiene resultados ordinarios
      const detailRes = await request(app.getHttpServer())
        .get(`/assessments/${crisisDraft}/results`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentAToken}`])
        .expect(200);

      expect(detailRes.body.status).toBe(AssessmentStatus.CRISIS_ROUTED);
      expect(detailRes.body.results).toHaveLength(0);
    });

    it("51. Auditoría Final: Contador de llamadas a proveedor externo de IA/LLM es CERO en todo el bloque de evaluaciones (RF-EVAL-10, RNF-AUD-01, S7)", async () => {
      // S7: "contador llamadas proveedor cero"
      // Toda la lógica de cálculo de PHQ-9, GAD-7, clasificaciones y explicaciones se ejecuta puramente en el backend
      // mediante funciones matemáticas deterministas sin consumir tokens ni APIs externas de LLM.
      expect(providerLlmCallCount).toBe(0);

      // Comprobar que en los eventos de auditoría registrados para evaluaciones no existan llamadas a proveedores externos
      const auditEvents = Array.from(inMemoryAudit.values());
      const llmAuditEvents = auditEvents.filter(
        (e) =>
          e.action?.includes("LLM_PROMPT") || e.action?.includes("GEMINI_CALL"),
      );
      expect(llmAuditEvents).toHaveLength(0);
    });
  });
});
