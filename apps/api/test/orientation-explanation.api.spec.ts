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
  OrientationLevel,
  CLINICAL_EVALUATION_DISCLAIMER,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";

describe("Clasificación y Explicación con Plantillas Versionadas API (CM-RUL-005 / RF-RULE-03, RF-RULE-04, HU-EVAL-05)", () => {
  let app: INestApplication;
  const validCsrfToken = "valid-csrf-token-32bytes-hex";

  const studentId = "student-explain-test-3333";
  const studentToken = "token-student-explain-32bytes-len";

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();

  beforeAll(async () => {
    const pwHash = await hashPassword("Segura2026!Password");

    inMemoryUsers.set(studentId, {
      id: studentId,
      email: "alumno.explain@unsch.edu.pe",
      fullName: "Estudiante Explicación Orientativa",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });
    inMemorySessions.set(hashSessionToken(studentToken), {
      id: "session-student-explain",
      userId: studentId,
      tokenHash: hashSessionToken(studentToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 3600000),
      createdAt: new Date(),
      user: inMemoryUsers.get(studentId),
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

  it("1. Genera explicación orientativa para PHQ-9 MINIMAL sin tecnicismos ni diagnósticos (RF-RULE-03)", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/explain")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        instrumentCode: "PHQ9",
        totalScore: 2,
        severityLevel: OrientationLevel.MINIMAL,
        criticalSignalDetected: false,
      });

    expect(res.status).toBe(201);
    expect(res.body.instrumentCode).toBe("PHQ9");
    expect(res.body.totalScore).toBe(2);
    expect(res.body.severityLevel).toBe(OrientationLevel.MINIMAL);
    expect(res.body.title).toBe("Sintomatología depresiva mínima");
    expect(res.body.summaryCopy).toBeDefined();
    expect(res.body.detailedExplanation).toBeDefined();
    expect(res.body.actionRecommendations.length).toBeGreaterThan(0);
    expect(res.body.crisisGuidance).toBeUndefined();
    expect(res.body.disclaimer).toBe(CLINICAL_EVALUATION_DISCLAIMER);
    expect(res.body.templateVersion).toBe(1);
  });

  it("2. Incorpora sección de crisisGuidance cuando criticalSignalDetected es true (HU-EVAL-05)", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/explain")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        instrumentCode: "PHQ9",
        totalScore: 1,
        severityLevel: OrientationLevel.MINIMAL,
        criticalSignalDetected: true,
        criticalItemScore: 1,
      });

    expect(res.status).toBe(201);
    expect(res.body.criticalSignalDetected).toBe(true);
    expect(res.body.criticalItemScore).toBe(1);
    expect(res.body.crisisGuidance).toBeDefined();
    expect(res.body.crisisGuidance).toContain("Línea 113 (opción 5)");
    expect(res.body.crisisGuidance).toContain("Bienestar Universitario UNSCH");
  });

  it("3. Genera explicación orientativa para GAD-7 MODERATE con pautas de relajación (RF-RULE-04)", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/explain")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        instrumentCode: "GAD7",
        totalScore: 11,
        severityLevel: OrientationLevel.MODERATE,
      });

    expect(res.status).toBe(201);
    expect(res.body.instrumentCode).toBe("GAD7");
    expect(res.body.severityLevel).toBe(OrientationLevel.MODERATE);
    expect(res.body.title).toBe("Nivel de ansiedad moderado");
    expect(res.body.actionRecommendations.length).toBeGreaterThan(1);
  });

  it("4. Genera explicación orientativa para GAD-7 CRITICAL con recomendaciones de atención especializada (RF-RULE-04)", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/explain")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        instrumentCode: "GAD7",
        totalScore: 19,
        severityLevel: OrientationLevel.CRITICAL,
      });

    expect(res.status).toBe(201);
    expect(res.body.instrumentCode).toBe("GAD7");
    expect(res.body.severityLevel).toBe(OrientationLevel.CRITICAL);
    expect(res.body.title).toBe("Nivel de ansiedad severo");
    expect(
      res.body.actionRecommendations.some((r: string) =>
        r.includes("Línea 113"),
      ),
    ).toBe(true);
  });

  it("5. Rechaza con 400 Bad Request si el código de instrumento es inválido", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/explain")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        instrumentCode: "INVALID_INST",
        totalScore: 5,
        severityLevel: OrientationLevel.MILD,
      });

    expect(res.status).toBe(400);
    expect(res.body.error?.message || res.body.message).toContain(
      "Fallo de validación",
    );
    expect(res.body.error?.fieldErrors).toBeDefined();
    expect(
      res.body.error.fieldErrors.some(
        (fe: any) => fe.field === "instrumentCode",
      ),
    ).toBe(true);
  });

  it("6. Rechaza con 400 Bad Request si falta el nivel de severidad", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/explain")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        instrumentCode: "PHQ9",
        totalScore: 5,
      });

    expect(res.status).toBe(400);
    expect(res.body.error?.message || res.body.message).toContain(
      "Fallo de validación",
    );
  });

  it("7. Rechaza con 400 Bad Request si el puntaje total es negativo", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/explain")
      .set("Cookie", [
        `${COOKIE_NAMES.SESSION}=${studentToken}`,
        `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
      ])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        instrumentCode: "PHQ9",
        totalScore: -3,
        severityLevel: OrientationLevel.MINIMAL,
      });

    expect(res.status).toBe(400);
    expect(res.body.error?.message || res.body.message).toContain(
      "Fallo de validación",
    );
    expect(
      res.body.error.fieldErrors.some((fe: any) => fe.field === "totalScore"),
    ).toBe(true);
  });

  it("8. Rechaza con 401 Unauthorized para peticiones no autenticadas", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/explain")
      .set("Cookie", [`${COOKIE_NAMES.CSRF}=${validCsrfToken}`])
      .set(CSRF_HEADER_NAME, validCsrfToken)
      .send({
        instrumentCode: "PHQ9",
        totalScore: 2,
        severityLevel: OrientationLevel.MINIMAL,
      });

    expect(res.status).toBe(401);
  });

  it("9. Rechaza con 403 Forbidden si falta el token CSRF (seguridad mutante)", async () => {
    const res = await request(app.getHttpServer())
      .post("/evaluations/explain")
      .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`])
      .send({
        instrumentCode: "PHQ9",
        totalScore: 2,
        severityLevel: OrientationLevel.MINIMAL,
      });

    expect(res.status).toBe(403);
  });
});
