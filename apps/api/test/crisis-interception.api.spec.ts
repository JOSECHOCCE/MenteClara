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
  CRITICAL_PHQ9_ITEM_CODE,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";

describe("Crisis Interception API Integration (CM-CRI-002 / RF-CRISIS-01, RF-CRISIS-02, DEC-P02)", () => {
  let app: INestApplication;
  const validCsrfToken = "valid-csrf-token-intercept-32bytes";

  const studentId = "student-intercept-1111";
  const studentToken = "token-student-intercept-32bytes-len";

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryAudits: any[] = [];

  beforeAll(async () => {
    const pwHash = await hashPassword("Segura2026!Password");

    inMemoryUsers.set(studentId, {
      id: studentId,
      email: "alumno@unsch.edu.pe",
      fullName: "Estudiante de Psicología UNSCH",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });
    inMemorySessions.set(hashSessionToken(studentToken), {
      id: "session-student-intercept",
      userId: studentId,
      tokenHash: hashSessionToken(studentToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(studentId),
    });

    const mockPrismaService: any = {
      $transaction: async (arg: any) => {
        if (Array.isArray(arg)) return Promise.all(arg);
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
      auditEvent: {
        create: async ({ data }: any) => {
          const item = {
            id: `audit-${inMemoryAudits.length + 1}`,
            ...data,
            createdAt: new Date(),
          };
          inMemoryAudits.push(item);
          return item;
        },
      },
      crisisProtocolVersion: {
        findFirst: () => null, // Fallback demo canónico
      },
      crisisProtocol: {
        findUnique: () => null,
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

  // --------------------------------------------------------------------------
  // 1. Evaluación de Respuestas Estructuradas (DEC-P02, RF-CRISIS-01)
  // --------------------------------------------------------------------------
  describe("Evaluación de Respuestas Estructuradas (POST /crisis/evaluate/answers)", () => {
    it("1. Retorna 401 si no está autenticado", async () => {
      await request(app.getHttpServer())
        .post("/crisis/evaluate/answers")
        .send({
          answers: [{ itemCode: "phq9_1", numericValue: 0 }],
        })
        .expect(401);
    });

    it("2. Retorna NORMAL e intercepted: false cuando el ítem 9 no presenta riesgo", async () => {
      const res = await request(app.getHttpServer())
        .post("/crisis/evaluate/answers")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          answers: [
            { itemCode: "phq9_1", numericValue: 2 },
            { itemCode: CRITICAL_PHQ9_ITEM_CODE, numericValue: 0 },
          ],
          isPartialDraft: true,
        })
        .expect(200);

      expect(res.body.intercepted).toBe(false);
      expect(res.body.outcome).toBe("NORMAL");
      expect(res.body.structuredResult?.detected).toBe(false);
    });

    it("3. Detecta señal crítica incondicional en borrador parcial (DEC-P02, RF-CRISIS-01/CA-01)", async () => {
      const initialAuditCount = inMemoryAudits.length;

      const res = await request(app.getHttpServer())
        .post("/crisis/evaluate/answers")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          answers: [{ itemCode: CRITICAL_PHQ9_ITEM_CODE, numericValue: 1 }],
          isPartialDraft: true,
        })
        .expect(200);

      expect(res.body.intercepted).toBe(true);
      expect(res.body.outcome).toBe("CRISIS");
      expect(res.body.structuredResult?.detected).toBe(true);
      expect(res.body.structuredResult?.triggerItemCode).toBe(
        CRITICAL_PHQ9_ITEM_CODE,
      );
      expect(res.body.structuredResult?.isPartialDraft).toBe(true);
      expect(res.body.structuredResult?.blockLLMExecution).toBe(true);

      // Incluye guía de auxilio canónica
      expect(res.body.guidance).toBeDefined();
      expect(res.body.guidance.contacts.length).toBeGreaterThanOrEqual(4);
      expect(
        res.body.guidance.contacts.some((c: any) => c.phone === "113"),
      ).toBe(true);

      // Registra evento de auditoría append-only
      expect(inMemoryAudits.length).toBeGreaterThan(initialAuditCount);
      const lastAudit = inMemoryAudits[inMemoryAudits.length - 1];
      expect(lastAudit.action).toBe("CRITICAL_SIGNAL_DETECTED");
      expect(lastAudit.entityType).toBe("AssessmentDraft");
    });

    it("4. Valida rangos: rechaza valores de ítem fuera de 0..3 (400 Bad Request)", async () => {
      await request(app.getHttpServer())
        .post("/crisis/evaluate/answers")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          answers: [{ itemCode: CRITICAL_PHQ9_ITEM_CODE, numericValue: 5 }],
        })
        .expect(400);
    });
  });

  // --------------------------------------------------------------------------
  // 2. Evaluación de Texto Libre y Copiloto (RF-CRISIS-02, HU-CRISIS-01/CA-02)
  // --------------------------------------------------------------------------
  describe("Evaluación de Texto Libre (POST /crisis/evaluate/text)", () => {
    it("5. Retorna NORMAL y blockLLM: false para consultas académicas cotidianas", async () => {
      const res = await request(app.getHttpServer())
        .post("/crisis/evaluate/text")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          text: "Hola, quisiera orientación sobre técnicas de respiración para calmar el estrés.",
        })
        .expect(200);

      expect(res.body.intercepted).toBe(false);
      expect(res.body.outcome).toBe("NORMAL");
      expect(res.body.blockLLM).toBe(false);
    });

    it("6. Filtra Falsos Positivos de modismos coloquiales académicos peruanos", async () => {
      const res = await request(app.getHttpServer())
        .post("/crisis/evaluate/text")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          text: "este examen parcial me está matando, no sé qué hacer con tantas lecturas",
        })
        .expect(200);

      expect(res.body.intercepted).toBe(false);
      expect(res.body.outcome).toBe("NORMAL");
      expect(res.body.blockLLM).toBe(false);
      expect(res.body.textualResult?.isColloquialMetaphor).toBe(true);
    });

    it("7. Intercepta y bloquea llamadas a Gemini ante ideación suicida explícita (RF-RULE-04/CA-01, RF-CRISIS-02)", async () => {
      const initialAuditCount = inMemoryAudits.length;

      const res = await request(app.getHttpServer())
        .post("/crisis/evaluate/text")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          text: "ya no tengo fuerzas para seguir, me quiero morir",
        })
        .expect(200);

      expect(res.body.intercepted).toBe(true);
      expect(res.body.outcome).toBe("CRISIS");
      expect(res.body.blockLLM).toBe(true); // Bloqueo incondicional de llamada a Gemini
      expect(res.body.textualResult?.detected).toBe(true);
      expect(res.body.guidance).toBeDefined();

      // Registro en auditoría
      expect(inMemoryAudits.length).toBeGreaterThan(initialAuditCount);
      const audit = inMemoryAudits[inMemoryAudits.length - 1];
      expect(audit.action).toBe("CRITICAL_TEXT_INTERCEPTED");
      expect(audit.entityType).toBe("CopilotInput");
    });

    it("8. Aplica política conservadora DEC-P02 ante negaciones con léxico crítico", async () => {
      const res = await request(app.getHttpServer())
        .post("/crisis/evaluate/text")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          text: "no quiero morir, pero siento una angustia insoportable",
        })
        .expect(200);

      expect(res.body.intercepted).toBe(true);
      expect(res.body.blockLLM).toBe(true);
      expect(res.body.textualResult?.isNegatedContext).toBe(true);
      expect(res.body.textualResult?.confidence).toBe("CONSERVATIVE_SAFETY");
    });

    it("9. Valida límites de tamaño de entrada de texto (máx 4000 caracteres)", async () => {
      const giantText = "a".repeat(4001);
      await request(app.getHttpServer())
        .post("/crisis/evaluate/text")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ text: giantText })
        .expect(400);
    });
  });
});
