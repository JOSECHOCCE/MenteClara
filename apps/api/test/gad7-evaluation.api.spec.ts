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
  CANONICAL_GAD7_THRESHOLDS,
  CLINICAL_EVALUATION_DISCLAIMER,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";

describe("Cálculo Determinista Local de GAD-7 API (CM-RUL-004 / RF-RULE-02, RNF-REL-01, HU-EVAL-05)", () => {
  let app: INestApplication;
  const validCsrfToken = "valid-csrf-token-32bytes-hex";

  const studentId = "student-gad7-test-2222";
  const studentToken = "token-student-gad7-32bytes-len";

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryInstruments = new Map<string, any>();
  const inMemoryConfigs = new Map<string, any>();

  const instGad7Id = "inst-gad7-scoring-id";

  const validMinimalGad7Responses = {
    gad7_1: 0,
    gad7_2: 0,
    gad7_3: 0,
    gad7_4: 0,
    gad7_5: 0,
    gad7_6: 0,
    gad7_7: 0,
  };

  beforeAll(async () => {
    const pwHash = await hashPassword("Segura2026!Password");

    inMemoryUsers.set(studentId, {
      id: studentId,
      email: "alumno.gad7@unsch.edu.pe",
      fullName: "Estudiante Evaluación Ansiedad",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });
    inMemorySessions.set(hashSessionToken(studentToken), {
      id: "session-student-gad7",
      userId: studentId,
      tokenHash: hashSessionToken(studentToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 3600000),
      createdAt: new Date(),
      user: inMemoryUsers.get(studentId),
    });

    inMemoryInstruments.set(instGad7Id, {
      id: instGad7Id,
      code: InstrumentCode.GAD7,
      name: "Generalized Anxiety Disorder-7",
      category: "ANXIETY",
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
        create: async (args: any) => ({
          id: "audit-" + Date.now(),
          ...args.data,
        }),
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

  it("1. Evaluación determinista de GAD-7 con puntaje mínimo 0 (RF-RULE-02/CA-01)", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/gad7")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ responses: validMinimalGad7Responses });

    expect(res.status).toBe(201);
    expect(res.body.instrumentCode).toBe("GAD7");
    expect(res.body.totalScore).toBe(0);
    expect(res.body.maxScore).toBe(21);
    expect(res.body.severityLevel).toBe(OrientationLevel.MINIMAL);
    expect(res.body.disclaimer).toBe(CLINICAL_EVALUATION_DISCLAIMER);
    expect(res.body.itemBreakdown).toHaveLength(7);
    expect(res.body.hasComplementaryAnswers).toBe(false);
  });

  it("2. Evalúa sintomatología severa (puntaje alto 18) con nivel CRITICAL (RF-RULE-02/CA-01, CA-03)", async () => {
    const highResponses = {
      gad7_1: 3,
      gad7_2: 3,
      gad7_3: 3,
      gad7_4: 3,
      gad7_5: 2,
      gad7_6: 2,
      gad7_7: 2,
    };

    const res = await request(app.getHttpServer())
      .post("/evaluations/gad7")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ responses: highResponses });

    expect(res.status).toBe(201);
    expect(res.body.totalScore).toBe(18);
    expect(res.body.severityLevel).toBe(OrientationLevel.CRITICAL);
    expect(res.body.suggestedActions.length).toBeGreaterThan(0);
  });

  it("3. Evalúa niveles intermedios de ansiedad (MILD: 7, MODERATE: 12)", async () => {
    // MILD (5..9)
    const mildRes = await request(app.getHttpServer())
      .post("/evaluations/gad7")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        responses: {
          ...validMinimalGad7Responses,
          gad7_1: 2,
          gad7_2: 2,
          gad7_3: 3,
        },
      });

    expect(mildRes.status).toBe(201);
    expect(mildRes.body.totalScore).toBe(7);
    expect(mildRes.body.severityLevel).toBe(OrientationLevel.MILD);

    // MODERATE (10..14)
    const modRes = await request(app.getHttpServer())
      .post("/evaluations/gad7")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        responses: {
          ...validMinimalGad7Responses,
          gad7_1: 3,
          gad7_2: 3,
          gad7_3: 3,
          gad7_4: 3,
        },
      });

    expect(modRes.status).toBe(201);
    expect(modRes.body.totalScore).toBe(12);
    expect(modRes.body.severityLevel).toBe(OrientationLevel.MODERATE);
  });

  it("4. Inclusión de respuestas complementarias asociadas sin alteración del puntaje psicométrico (RF-RULE-02/CA-02)", async () => {
    const payload = {
      responses: {
        ...validMinimalGad7Responses,
        gad7_1: 2,
        gad7_2: 2, // 4 -> MINIMAL
      },
      complementaryResponses: {
        anxiety_trigger: "EXAMENES_PARCIALES",
        coping_strategy: "EJERCICIO",
      },
    };

    const res = await request(app.getHttpServer())
      .post("/evaluations/gad7")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.totalScore).toBe(4);
    expect(res.body.severityLevel).toBe(OrientationLevel.MINIMAL);
    expect(res.body.hasComplementaryAnswers).toBe(true);
    expect(res.body.complementaryResponses).toEqual(
      payload.complementaryResponses,
    );
  });

  it("5. Rechaza con 400 Bad Request si faltan ítems del GAD-7 (RF-RULE-02/CA-01)", async () => {
    const incomplete = { ...validMinimalGad7Responses };
    delete (incomplete as any).gad7_5;

    const res = await request(app.getHttpServer())
      .post("/evaluations/gad7")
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
      ...validMinimalGad7Responses,
      gad7_2: 4, // Excede 3
    };

    const res = await request(app.getHttpServer())
      .post("/evaluations/gad7")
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
        (fe: any) => fe.field === "responses.gad7_2",
      ),
    ).toBe(true);
  });

  it("7. Rechaza con 401 Unauthorized para peticiones no autenticadas", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/gad7")
      .set("Cookie", [`${COOKIE_NAMES.CSRF}=${validCsrfToken}`])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({ responses: validMinimalGad7Responses });

    expect(res.status).toBe(401);
  });

  it("8. Rechaza con 403 Forbidden si falta el token CSRF (seguridad mutante)", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/gad7")
      .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`])
      .send({ responses: validMinimalGad7Responses });

    expect(res.status).toBe(403);
  });

  it("9. Aplica la configuración de reglas personalizada publicada cuando existe en base de datos", async () => {
    const customConfigId = "cfg-gad7-v2";
    inMemoryConfigs.set(customConfigId, {
      id: customConfigId,
      instrumentId: instGad7Id,
      versionNumber: 2,
      title: "Configuración Especial GAD-7 UNSCH 2026",
      sourceReference: "Spitzer et al. Adaptación 2026",
      status: RuleConfigurationStatus.PUBLISHED,
      thresholds: [
        {
          level: OrientationLevel.MINIMAL,
          minScore: 0,
          maxScore: 6,
          title: "Umbral Especial Leve",
        },
        {
          level: OrientationLevel.CRITICAL,
          minScore: 7,
          maxScore: 21,
          title: "Umbral Especial Severo",
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app.getHttpServer())
      .post("/evaluations/gad7")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        responses: {
          ...validMinimalGad7Responses,
          gad7_1: 3,
          gad7_2: 3, // Total 6 -> con umbral especial cae en MINIMAL (0..6)
        },
      });

    expect(res.status).toBe(201);
    expect(res.body.totalScore).toBe(6);
    expect(res.body.ruleVersionNumber).toBe(2);
    expect(res.body.severityTitle).toBe("Umbral Especial Leve");
  });
});
