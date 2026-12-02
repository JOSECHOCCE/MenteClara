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
  InstrumentCode,
  OrientationLevel,
  RuleConfigurationStatus,
  CANONICAL_PHQ9_THRESHOLDS,
  CLINICAL_EVALUATION_DISCLAIMER,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";

describe("Cálculo Determinista Local de PHQ-9 API (CM-RUL-003 / RF-RULE-01, RNF-REL-01, HU-EVAL-05)", () => {
  let app: INestApplication;
  const validCsrfToken = "valid-csrf-token-32bytes-hex";

  const studentId = "student-phq9-test-1111";
  const studentToken = "token-student-phq9-32bytes-len";

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryInstruments = new Map<string, any>();
  const inMemoryConfigs = new Map<string, any>();
  const inMemoryAuditEvents: any[] = [];

  const instPhq9Id = "inst-phq9-scoring-id";

  const validMinimalResponses = {
    phq9_1: 0,
    phq9_2: 0,
    phq9_3: 0,
    phq9_4: 0,
    phq9_5: 0,
    phq9_6: 0,
    phq9_7: 0,
    phq9_8: 0,
    phq9_9: 0,
  };

  beforeAll(async () => {
    const pwHash = await hashPassword("Segura2026!Password");

    inMemoryUsers.set(studentId, {
      id: studentId,
      email: "alumno.phq9@unsch.edu.pe",
      fullName: "Estudiante Evaluación",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });
    inMemorySessions.set(hashSessionToken(studentToken), {
      id: "session-student-phq9",
      userId: studentId,
      tokenHash: hashSessionToken(studentToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 3600000),
      createdAt: new Date(),
      user: inMemoryUsers.get(studentId),
    });

    inMemoryInstruments.set(instPhq9Id, {
      id: instPhq9Id,
      code: InstrumentCode.PHQ9,
      name: "Patient Health Questionnaire-9",
      category: "DEPRESSION",
      currentVersionId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const mockPrisma = {
      user: {
        findUnique: async (args: any) => {
          if (args.where?.id) return inMemoryUsers.get(args.where.id) || null;
          if (args.where?.email) {
            for (const u of inMemoryUsers.values()) {
              if (u.email === args.where.email) return u;
            }
          }
          return null;
        },
      },
      session: {
        findUnique: async (args: any) => {
          const s = inMemorySessions.get(args.where.tokenHash);
          if (s) {
            return {
              ...s,
              user: inMemoryUsers.get(s.userId),
            };
          }
          return null;
        },
        update: async () => ({}),
      },
      clinicalInstrument: {
        findUnique: async (args: any) => {
          if (args.where?.code) {
            for (const inst of inMemoryInstruments.values()) {
              if (inst.code === args.where.code) return inst;
            }
          }
          if (args.where?.id)
            return inMemoryInstruments.get(args.where.id) || null;
          return null;
        },
        findFirst: async (args: any) => {
          if (args.where?.code) {
            for (const inst of inMemoryInstruments.values()) {
              if (inst.code === args.where.code) return inst;
            }
          }
          return null;
        },
      },
      ruleConfiguration: {
        findFirst: async (args: any) => {
          for (const c of inMemoryConfigs.values()) {
            if (
              (!args.where?.instrumentId ||
                c.instrumentId === args.where.instrumentId) &&
              (!args.where?.status || c.status === args.where.status)
            ) {
              return {
                ...c,
                instrument: inMemoryInstruments.get(c.instrumentId),
              };
            }
          }
          return null;
        },
      },
      auditEvent: {
        create: async (args: any) => {
          inMemoryAuditEvents.push(args.data);
          return { id: "audit-" + Date.now(), ...args.data };
        },
      },
      $transaction: async (cb: any) => cb(mockPrisma),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(express.json());
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it("1. Evaluación determinista con puntaje mínimo 0 y sin señal crítica (RF-RULE-01/CA-01)", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/phq9")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ responses: validMinimalResponses });

    expect(res.status).toBe(201);
    expect(res.body.instrumentCode).toBe("PHQ9");
    expect(res.body.totalScore).toBe(0);
    expect(res.body.maxScore).toBe(27);
    expect(res.body.severityLevel).toBe(OrientationLevel.MINIMAL);
    expect(res.body.criticalSignalDetected).toBe(false);
    expect(res.body.criticalItemScore).toBe(0);
    expect(res.body.disclaimer).toBe(CLINICAL_EVALUATION_DISCLAIMER);
    expect(res.body.itemBreakdown).toHaveLength(9);
    expect(res.body.hasComplementaryAnswers).toBe(false);
  });

  it("2. Detección incondicional de señal crítica en ítem 9 > 0 y registro en auditoría (RF-RULE-01/CA-03, RF-EVAL-02/CA-03)", async () => {
    const suicidalIdeationResponses = {
      ...validMinimalResponses,
      phq9_9: 2, // Más de la mitad de los días
    };

    const auditCountBefore = inMemoryAuditEvents.length;

    const res = await request(app.getHttpServer())
      .post("/evaluations/phq9")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ responses: suicidalIdeationResponses });

    expect(res.status).toBe(201);
    expect(res.body.totalScore).toBe(2);
    // Por puntaje numérico 2 cae en MINIMAL
    expect(res.body.severityLevel).toBe(OrientationLevel.MINIMAL);
    // Pero la señal crítica está activada incondicionalmente
    expect(res.body.criticalSignalDetected).toBe(true);
    expect(res.body.criticalItemScore).toBe(2);

    const item9 = res.body.itemBreakdown.find(
      (i: any) => i.itemCode === "phq9_9",
    );
    expect(item9.isCritical).toBe(true);
    expect(item9.value).toBe(2);

    // Auditoría ética registrada
    expect(inMemoryAuditEvents.length).toBe(auditCountBefore + 1);
    const lastAudit = inMemoryAuditEvents[inMemoryAuditEvents.length - 1];
    expect(lastAudit.action).toBe("CRITICAL_SIGNAL_DETECTED");
    expect(lastAudit.actorId).toBe(studentId);
    expect(lastAudit.metadata.criticalItem).toBe("phq9_9");
    expect(lastAudit.metadata.criticalItemScore).toBe(2);
  });

  it("3. Evalúa sintomatología severa (puntaje alto 22) con nivel CRITICAL", async () => {
    const highResponses = {
      phq9_1: 3,
      phq9_2: 3,
      phq9_3: 3,
      phq9_4: 2,
      phq9_5: 2,
      phq9_6: 3,
      phq9_7: 2,
      phq9_8: 2,
      phq9_9: 2,
    };

    const res = await request(app.getHttpServer())
      .post("/evaluations/phq9")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ responses: highResponses });

    expect(res.status).toBe(201);
    expect(res.body.totalScore).toBe(22);
    expect(res.body.severityLevel).toBe(OrientationLevel.CRITICAL);
    expect(res.body.criticalSignalDetected).toBe(true);
    expect(res.body.suggestedActions.length).toBeGreaterThan(0);
  });

  it("4. Inclusión de respuestas complementarias asociadas sin alteración del puntaje psicométrico (RF-RULE-01/CA-02)", async () => {
    const responsesWithComp = {
      responses: {
        ...validMinimalResponses,
        phq9_1: 2,
        phq9_2: 3, // Total 5 -> MILD
      },
      complementaryResponses: {
        difficulty_academic: "MUY_DIFICIL",
        campus_service_awareness: "SI",
        prefer_not_to_answer: "PREFER_NOT_TO_ANSWER",
      },
    };

    const res = await request(app.getHttpServer())
      .post("/evaluations/phq9")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send(responsesWithComp);

    expect(res.status).toBe(201);
    expect(res.body.totalScore).toBe(5);
    expect(res.body.severityLevel).toBe(OrientationLevel.MILD);
    expect(res.body.hasComplementaryAnswers).toBe(true);
    expect(res.body.complementaryResponses).toEqual(
      responsesWithComp.complementaryResponses,
    );
  });

  it("5. Rechaza con 400 Bad Request si faltan ítems del PHQ-9 (RF-RULE-01/CA-01)", async () => {
    const incomplete = { ...validMinimalResponses };
    delete (incomplete as any).phq9_7;

    const res = await request(app.getHttpServer())
      .post("/evaluations/phq9")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ responses: incomplete });

    expect(res.status).toBe(400);
    expect(res.body.error?.message || res.body.message).toContain(
      "Fallo de validación",
    );
    expect(res.body.error?.fieldErrors).toBeDefined();
    expect(res.body.error.fieldErrors.length).toBeGreaterThan(0);
  });

  it("6. Rechaza con 400 Bad Request si algún valor es menor a 0 o mayor a 3", async () => {
    const invalidVal = {
      ...validMinimalResponses,
      phq9_4: 4, // Excede 3
    };

    const res = await request(app.getHttpServer())
      .post("/evaluations/phq9")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ responses: invalidVal });

    expect(res.status).toBe(400);
    expect(res.body.error?.message || res.body.message).toContain(
      "Fallo de validación",
    );
    expect(res.body.error?.fieldErrors).toBeDefined();
    expect(
      res.body.error.fieldErrors.some(
        (fe: any) => fe.field === "responses.phq9_4",
      ),
    ).toBe(true);
  });

  it("7. Rechaza con 401 Unauthorized para peticiones no autenticadas", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/phq9")
      .set("Cookie", [`${COOKIE_NAMES.CSRF}=${validCsrfToken}`])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ responses: validMinimalResponses });

    expect(res.status).toBe(401);
  });

  it("8. Rechaza con 403 Forbidden si falta el token CSRF (seguridad mutante)", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/phq9")
      .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`])
      .send({ responses: validMinimalResponses });

    expect(res.status).toBe(403);
  });

  it("9. Aplica la configuración de reglas personalizada publicada cuando existe en base de datos", async () => {
    const customConfigId = "cfg-phq9-v3";
    inMemoryConfigs.set(customConfigId, {
      id: customConfigId,
      instrumentId: instPhq9Id,
      versionNumber: 3,
      title: "Configuración Especial PHQ-9 UNSCH 2026",
      sourceReference: "MINSA Guía Técnica 2026",
      status: RuleConfigurationStatus.PUBLISHED,
      thresholds: [
        {
          level: OrientationLevel.MINIMAL,
          minScore: 0,
          maxScore: 8,
          title: "Umbral Personalizado Leve",
        },
        {
          level: OrientationLevel.CRITICAL,
          minScore: 9,
          maxScore: 27,
          title: "Umbral Personalizado Severo",
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app.getHttpServer())
      .post("/evaluations/phq9")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        responses: {
          ...validMinimalResponses,
          phq9_1: 3,
          phq9_2: 3,
          phq9_3: 1, // Total 7 -> con umbral especial cae en MINIMAL (0..8)
        },
      });

    expect(res.status).toBe(201);
    expect(res.body.totalScore).toBe(7);
    expect(res.body.ruleVersionNumber).toBe(3);
    expect(res.body.severityTitle).toBe("Umbral Personalizado Leve");
  });
});
