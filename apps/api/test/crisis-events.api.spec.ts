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
  CrisisTriggerSource,
  CrisisEventStatus,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";

describe("Crisis Events and Minimal Acknowledgement API Integration (CM-CRI-004 / RF-CRISIS-06, HU-CRISIS-04)", () => {
  let app: INestApplication;
  const validCsrfToken = "valid-csrf-token-crisis-32bytes";

  const studentAId = "student-event-a-1111";
  const studentAToken = "token-student-event-a-32bytes-len";

  const studentBId = "student-event-b-2222";
  const studentBToken = "token-student-event-b-32bytes-len";

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryEvents = new Map<string, any>();
  const inMemoryAudit = new Map<string, any>();

  beforeAll(async () => {
    const pwHash = await hashPassword("Segura2026!Password");

    inMemoryUsers.set(studentAId, {
      id: studentAId,
      email: "estudiante.a@unsch.edu.pe",
      fullName: "Estudiante A UNSCH",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });

    inMemorySessions.set(hashSessionToken(studentAToken), {
      id: "session-student-event-a",
      userId: studentAId,
      tokenHash: hashSessionToken(studentAToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(studentAId),
    });

    inMemoryUsers.set(studentBId, {
      id: studentBId,
      email: "estudiante.b@unsch.edu.pe",
      fullName: "Estudiante B UNSCH",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });

    inMemorySessions.set(hashSessionToken(studentBToken), {
      id: "session-student-event-b",
      userId: studentBId,
      tokenHash: hashSessionToken(studentBToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(studentBId),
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
      auditEvent: {
        create: async ({ data }: any) => {
          const id = `audit-${Date.now()}-${Math.random()}`;
          const event = { id, ...data, createdAt: new Date() };
          inMemoryAudit.set(id, event);
          return event;
        },
      },
      crisisEvent: {
        create: async ({ data }: any) => {
          const id = `event-${Date.now()}-${Math.random()}`;
          const event = {
            id,
            userId: data.userId ?? null,
            triggerSource: data.triggerSource,
            ruleCode: data.ruleCode,
            protocolCode: data.protocolCode,
            protocolVersion: data.protocolVersion,
            status: data.status,
            acknowledgedAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          inMemoryEvents.set(id, event);
          return event;
        },
        findUnique: async ({ where }: any) => {
          return inMemoryEvents.get(where.id) || null;
        },
        findMany: async ({ where }: any) => {
          return Array.from(inMemoryEvents.values()).filter(
            (e) => !where?.userId || e.userId === where.userId,
          );
        },
        update: async ({ where, data }: any) => {
          const event = inMemoryEvents.get(where.id);
          if (!event) return null;
          Object.assign(event, data, { updatedAt: new Date() });
          return event;
        },
      },
      crisisProtocolVersion: {
        findFirst: async () => null,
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

  describe("Registro Mínimo de Evento de Crisis (RF-CRISIS-06/CA-01, HU-CRISIS-04)", () => {
    it("1. Retorna 401 Unauthorized si se intenta registrar sin sesión", async () => {
      await request(app.getHttpServer())
        .post("/crisis/events")
        .send({
          triggerSource: CrisisTriggerSource.STRUCTURED_PHQ9_ITEM9,
          ruleCode: "PHQ9_ITEM9_CRITICAL",
          protocolCode: "UNSCH_EMERGENCY_2026",
          protocolVersion: 1,
        })
        .expect(401);
    });

    it("2. Registra exitosamente evento técnico mínimo de crisis sin narrativa sensible (RF-CRISIS-06/CA-01)", async () => {
      const res = await request(app.getHttpServer())
        .post("/crisis/events")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          triggerSource: CrisisTriggerSource.STRUCTURED_PHQ9_ITEM9,
          ruleCode: "PHQ9_ITEM9_CRITICAL",
          protocolCode: "UNSCH_EMERGENCY_2026",
          protocolVersion: 1,
        })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.userId).toBe(studentAId);
      expect(res.body.triggerSource).toBe(
        CrisisTriggerSource.STRUCTURED_PHQ9_ITEM9,
      );
      expect(res.body.status).toBe(CrisisEventStatus.TRIGGERED);
      expect(res.body.acknowledgedAt).toBeUndefined();

      // Verificar que no existen campos de narrativa sensible
      expect(res.body.narrative).toBeUndefined();
      expect(res.body.freeText).toBeUndefined();
    });

    it("3. Rechaza payloads que intenten inyectar narrativa no autorizada (RNF-PRI-04)", async () => {
      const res = await request(app.getHttpServer())
        .post("/crisis/events")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          triggerSource: CrisisTriggerSource.FREE_TEXT_INTERCEPTION,
          ruleCode: "TEXT_CRITICAL_LEXICON",
          protocolCode: "UNSCH_EMERGENCY_2026",
          protocolVersion: 1,
          narrative: "Texto sensible prohibido",
        })
        .expect(400);

      expect(res.body.error).toBeDefined();
    });
  });

  describe("Acknowledgement Técnico y Salvaguardas Anti-IDOR (RF-CRISIS-06/CA-02, DEC-P02)", () => {
    let createdEventId: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post("/crisis/events")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          triggerSource: CrisisTriggerSource.MANUAL_HELP_BUTTON,
          ruleCode: "MANUAL_HELP_TRIGGER",
          protocolCode: "UNSCH_EMERGENCY_2026",
          protocolVersion: 1,
        })
        .expect(201);

      createdEventId = res.body.id;
    });

    it("4. Retorna 404 si el evento a confirmar no existe", async () => {
      await request(app.getHttpServer())
        .post("/crisis/events/event-inexistente-9999/acknowledge")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({})
        .expect(404);
    });

    it("5. Impide que un usuario ajeno confirme el evento de otro estudiante (Anti-IDOR / 403 Forbidden)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/crisis/events/${createdEventId}/acknowledge`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentBToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({})
        .expect(403);

      expect(res.body.error.message).toContain("OWNERSHIP_VIOLATION_IDOR");
    });

    it("6. El estudiante legítimo confirma visualización y la respuesta NO marca resolución clínica (DEC-P02)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/crisis/events/${createdEventId}/acknowledge`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ routedToSafeResource: false })
        .expect(200);

      expect(res.body.event.id).toBe(createdEventId);
      expect(res.body.event.status).toBe(CrisisEventStatus.ACKNOWLEDGED);
      expect(res.body.event.acknowledgedAt).toBeDefined();
      expect(res.body.clinicalResolution).toBe(false); // DEC-P02: Acknowledge jamás marca resolución clínica
      expect(res.body.message).toContain(
        "distingue la confirmación de la atención clínica",
      );
    });

    it("7. Si se confirma con routedToSafeResource marca estado SAFE_RESOURCE_ROUTED", async () => {
      const createRes = await request(app.getHttpServer())
        .post("/crisis/events")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          triggerSource: CrisisTriggerSource.STRUCTURED_PHQ9_ITEM9,
          ruleCode: "PHQ9_ITEM9_CRITICAL",
          protocolCode: "UNSCH_EMERGENCY_2026",
          protocolVersion: 1,
        })
        .expect(201);

      const ackRes = await request(app.getHttpServer())
        .post(`/crisis/events/${createRes.body.id}/acknowledge`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentAToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ routedToSafeResource: true })
        .expect(200);

      expect(ackRes.body.event.status).toBe(
        CrisisEventStatus.SAFE_RESOURCE_ROUTED,
      );
      expect(ackRes.body.clinicalResolution).toBe(false);
    });

    it("8. Consulta de eventos propios retorna solo registros del usuario autenticado (RF-CRISIS-06/CA-02)", async () => {
      const res = await request(app.getHttpServer())
        .get("/crisis/events/my-recent")
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentAToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
      for (const event of res.body) {
        expect(event.userId).toBe(studentAId);
      }
    });

    it("9. Los registros de auditoría no contienen texto libre ni narrativa sensible (RNF-AUD-03, RNF-PRI-04)", async () => {
      const auditEvents = Array.from(inMemoryAudit.values());
      const triggerAudits = auditEvents.filter(
        (e) => e.action === "CRISIS_EVENT_TRIGGERED",
      );
      const ackAudits = auditEvents.filter(
        (e) => e.action === "CRISIS_EVENT_ACKNOWLEDGED",
      );

      expect(triggerAudits.length).toBeGreaterThanOrEqual(1);
      expect(ackAudits.length).toBeGreaterThanOrEqual(1);

      for (const a of [...triggerAudits, ...ackAudits]) {
        const metadataStr = JSON.stringify(a.metadata || {});
        expect(metadataStr).not.toContain("narrative");
        expect(metadataStr).not.toContain("freeText");
        expect(metadataStr).not.toContain("no quiero vivir");
      }
    });
  });
});
