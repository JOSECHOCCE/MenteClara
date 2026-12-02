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
  CANONICAL_GAD7_THRESHOLDS,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";

describe("Rule Configurations API Integration (CM-RUL-002 / RF-RULE-06, RNF-MOD-03)", () => {
  let app: INestApplication;
  const validCsrfToken = "valid-csrf-token-32bytes-hex";

  const studentId = "student-rule-1111";
  const studentToken = "token-student-rule-32bytes-len";

  const psychologistId = "psycho-rule-2222";
  const psychologistToken = "token-psycho-rule-32bytes-len";

  const reviewerId = "reviewer-rule-3333";
  const reviewerToken = "token-reviewer-rule-32bytes-len";

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryInstruments = new Map<string, any>();
  const inMemoryConfigs = new Map<string, any>();

  const instPhq9Id = "inst-phq9-id";

  beforeAll(async () => {
    const pwHash = await hashPassword("Segura2026!Password");

    inMemoryUsers.set(studentId, {
      id: studentId,
      email: "alumno@unsch.edu.pe",
      fullName: "Estudiante San Cristóbal",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });
    inMemorySessions.set(hashSessionToken(studentToken), {
      id: "session-student-rule",
      userId: studentId,
      tokenHash: hashSessionToken(studentToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(studentId),
    });

    inMemoryUsers.set(psychologistId, {
      id: psychologistId,
      email: "psicologo@unsch.edu.pe",
      fullName: "Psicólogo Colegiado",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.PSYCHOLOGIST, name: "Psicólogo" } }],
    });
    inMemorySessions.set(hashSessionToken(psychologistToken), {
      id: "session-psycho-rule",
      userId: psychologistId,
      tokenHash: hashSessionToken(psychologistToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(psychologistId),
    });

    inMemoryUsers.set(reviewerId, {
      id: reviewerId,
      email: "revisor@unsch.edu.pe",
      fullName: "Revisor Clínico",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [
        { role: { code: UserRole.CLINICAL_REVIEWER, name: "Revisor Clínico" } },
      ],
    });
    inMemorySessions.set(hashSessionToken(reviewerToken), {
      id: "session-reviewer-rule",
      userId: reviewerId,
      tokenHash: hashSessionToken(reviewerToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(reviewerId),
    });

    // Instrumento base PHQ-9
    inMemoryInstruments.set(instPhq9Id, {
      id: instPhq9Id,
      code: InstrumentCode.PHQ9,
      name: "PHQ-9",
      category: "DEPRESSION",
    });

    const mockPrismaService = {
      $transaction: async (fn: any) => fn(mockPrismaService),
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
      clinicalInstrument: {
        findUnique: ({ where }: any) => {
          if (where.code) {
            return (
              Array.from(inMemoryInstruments.values()).find(
                (i) => i.code === where.code,
              ) || null
            );
          }
          if (where.id) return inMemoryInstruments.get(where.id) || null;
          return null;
        },
        create: ({ data }: any) => {
          const id = `inst-${data.code.toLowerCase()}`;
          const item = { id, ...data };
          inMemoryInstruments.set(id, item);
          return item;
        },
      },
      ruleConfiguration: {
        findFirst: ({ where, orderBy }: any) => {
          let list = Array.from(inMemoryConfigs.values());
          if (where.instrumentId) {
            list = list.filter((c) => c.instrumentId === where.instrumentId);
          }
          if (where.status) {
            list = list.filter((c) => c.status === where.status);
          }
          if (orderBy?.versionNumber === "desc") {
            list.sort((a, b) => b.versionNumber - a.versionNumber);
          }
          return list[0] || null;
        },
        findUnique: ({ where }: any) => {
          return inMemoryConfigs.get(where.id) || null;
        },
        findMany: ({ where }: any) => {
          let list = Array.from(inMemoryConfigs.values());
          if (where?.instrumentId) {
            list = list.filter((c) => c.instrumentId === where.instrumentId);
          }
          return list;
        },
        create: ({ data }: any) => {
          const id = `rule-cfg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const item = {
            id,
            ...data,
            instrument: inMemoryInstruments.get(data.instrumentId),
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          inMemoryConfigs.set(id, item);
          return item;
        },
        update: ({ where, data }: any) => {
          const item = inMemoryConfigs.get(where.id);
          if (!item) return null;
          Object.assign(item, data, { updatedAt: new Date() });
          return item;
        },
        updateMany: ({ where, data }: any) => {
          let count = 0;
          for (const item of inMemoryConfigs.values()) {
            if (
              (!where.instrumentId ||
                item.instrumentId === where.instrumentId) &&
              (!where.status || item.status === where.status)
            ) {
              Object.assign(item, data);
              count++;
            }
          }
          return { count };
        },
      },
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.use(express.json());
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe("GET /rule-configurations/active/:instrumentCode", () => {
    it("debe retornar la configuración activa públicamente o el fallback canónico", async () => {
      const res = await request(app.getHttpServer()).get(
        "/rule-configurations/active/PHQ9",
      );
      expect(res.status).toBe(200);
      expect(res.body.thresholds).toBeDefined();
      expect(Array.isArray(res.body.thresholds)).toBe(true);
    });
  });

  describe("Control de Acceso y Roles (RF-RULE-06/CA-03)", () => {
    it("prohíbe crear borradores a usuarios con rol STUDENT (403 Forbidden)", async () => {
      const res = await request(app.getHttpServer())
        .post("/rule-configurations")
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`])
        .send({
          instrumentCode: InstrumentCode.PHQ9,
          title: "Intento de estudiante",
          sourceReference: "Fuente cualquiera",
          thresholds: CANONICAL_PHQ9_THRESHOLDS,
        });

      expect(res.status).toBe(403);
    });

    it("rechaza configuraciones con solapamientos o huecos (400 Bad Request)", async () => {
      const invalidThresholds = [
        {
          level: OrientationLevel.MINIMAL,
          minScore: 0,
          maxScore: 5,
          title: "Solapado 1",
        },
        {
          level: OrientationLevel.MILD,
          minScore: 5, // solapamiento en 5
          maxScore: 27,
          title: "Solapado 2",
        },
      ];

      const res = await request(app.getHttpServer())
        .post("/rule-configurations")
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          instrumentCode: InstrumentCode.PHQ9,
          title: "Configuración inválida con solapamiento",
          sourceReference: "Referencia formal",
          thresholds: invalidThresholds,
        });

      expect(res.status).toBe(400);
      expect(res.body.message || res.body.error?.message).toContain(
        "solapamiento",
      );
    });
  });

  describe("Flujo Editorial Completo (DRAFT -> IN_REVIEW -> APPROVED -> PUBLISHED)", () => {
    let createdConfigId: string;

    it("1. Psicólogo crea un borrador válido (201 Created)", async () => {
      const res = await request(app.getHttpServer())
        .post("/rule-configurations")
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          instrumentCode: InstrumentCode.PHQ9,
          title: "Reglas PHQ-9 Semestre 2026-I",
          description: "Configuración revisada para el piloto universitario",
          sourceReference: "Kroenke et al. (2001)",
          thresholds: CANONICAL_PHQ9_THRESHOLDS,
        });

      expect(res.status).toBe(201);
      expect(res.body.id).toBeDefined();
      expect(res.body.status).toBe(RuleConfigurationStatus.DRAFT);
      expect(res.body.versionNumber).toBe(1);
      createdConfigId = res.body.id;
    });

    it("2. Psicólogo envía a revisión (200 OK -> IN_REVIEW)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/rule-configurations/${createdConfigId}/submit-review`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ]);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(RuleConfigurationStatus.IN_REVIEW);
    });

    it("3. Psicólogo intenta aprobar y es rechazado (403 Forbidden, RF-RULE-06/CA-03)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/rule-configurations/${createdConfigId}/approve`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          reviewReference: "Aprobación no autorizada",
        });

      expect(res.status).toBe(403);
    });

    it("4. Revisor clínico aprueba con referencia de revisión (200 OK -> APPROVED)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/rule-configurations/${createdConfigId}/approve`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          reviewReference:
            "REV-CLIN-2026-001 (Validación de Comité de Ética UNSCH)",
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(RuleConfigurationStatus.APPROVED);
      expect(res.body.reviewReference).toBe(
        "REV-CLIN-2026-001 (Validación de Comité de Ética UNSCH)",
      );
    });

    it("5. Revisor clínico publica la versión aprobada (200 OK -> PUBLISHED, RNF-MOD-03)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/rule-configurations/${createdConfigId}/publish`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ]);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe(RuleConfigurationStatus.PUBLISHED);
      expect(res.body.publishedAt).toBeDefined();
    });

    it("6. La consulta activa ahora retorna la versión publicada", async () => {
      const res = await request(app.getHttpServer()).get(
        "/rule-configurations/active/PHQ9",
      );
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(createdConfigId);
      expect(res.body.status).toBe(RuleConfigurationStatus.PUBLISHED);
    });
  });
});
