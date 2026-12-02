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
  CrisisProtocolStatus,
  CrisisContactChannel,
  CANONICAL_CRISIS_DISCLAIMER,
  CANONICAL_EMERGENCY_CONTACTS,
  CANONICAL_SAFE_RETURN_RESOURCES,
  STATIC_HARD_FALLBACK_CRISIS_GUIDANCE,
  COOKIE_NAMES,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";

describe("Crisis Urgent Guidance API Integration (CM-CRI-003 / RF-CRISIS-03, RF-CRISIS-04, RNF-DISP-01, HU-CRISIS-02)", () => {
  let app: INestApplication;

  const studentId = "student-guidance-1111";
  const studentToken = "token-student-guidance-32bytes-len";

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryAudit = new Map<string, any>();

  // Flag to simulate database failure (RNF-DISP-01)
  let simulateDatabaseFailure = false;

  beforeAll(async () => {
    const pwHash = await hashPassword("Segura2026!Password");

    inMemoryUsers.set(studentId, {
      id: studentId,
      email: "estudiante.ayuda@unsch.edu.pe",
      fullName: "Estudiante Ayacucho UNSCH",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });

    inMemorySessions.set(hashSessionToken(studentToken), {
      id: "session-student-guidance",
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
      crisisProtocolVersion: {
        findFirst: async () => {
          if (simulateDatabaseFailure) {
            throw new Error(
              "DB_CONNECTION_TIMEOUT: Simulación de caída catastrófica de BD (RNF-DISP-01)",
            );
          }
          // Retorna null por defecto para probar contingencia demo sin protocolo publicado
          return null;
        },
      },
      crisisProtocol: {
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

  describe("Control de Acceso y Sesión (HU-CRISIS-02)", () => {
    it("1. Retorna 401 Unauthorized si la petición no incluye cookie de sesión", async () => {
      const res = await request(app.getHttpServer())
        .get("/crisis/guidance")
        .expect(401);

      expect(res.body.error).toBeDefined();
    });

    it("2. Retorna 200 OK con sesión activa de estudiante y entrega guía con contingencia demo", async () => {
      const res = await request(app.getHttpServer())
        .get("/crisis/guidance")
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentToken}`)
        .expect(200);

      expect(res.body).toBeDefined();
      expect(res.body.fallbackMode).toBe("DEMO_CONTINGENCY");
      expect(res.body.disclaimer).toContain("Ley N° 30947");
      expect(res.body.title).toBeDefined();
      expect(res.body.generalGuidance).toBeDefined();
      expect(res.body.immediateSteps).toBeInstanceOf(Array);
      expect(res.body.immediateSteps.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe("Cumplimiento Clínico, Despatologización y Contactos Reales (RF-CRISIS-03, RF-CRISIS-04)", () => {
    it("3. No afirma diagnósticos clínicos patologizantes en la respuesta (RF-CRISIS-03/CA-01)", async () => {
      const res = await request(app.getHttpServer())
        .get("/crisis/guidance")
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentToken}`)
        .expect(200);

      const content = `${res.body.title} ${res.body.generalGuidance} ${res.body.immediateSteps.join(" ")}`;
      expect(content).not.toMatch(
        /\b(usted padece|diagnóstico de|trastorno depresivo mayor|patología mental)\b/i,
      );
    });

    it("4. Incluye contactos oficiales verificados y números no inventados (RF-CRISIS-04/CA-01)", async () => {
      const res = await request(app.getHttpServer())
        .get("/crisis/guidance")
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentToken}`)
        .expect(200);

      expect(res.body.contacts).toBeInstanceOf(Array);
      expect(res.body.contacts.length).toBeGreaterThanOrEqual(4);

      const minsa = res.body.contacts.find((c: any) => c.phone === "113");
      expect(minsa).toBeDefined();
      expect(minsa.channelType).toBe(CrisisContactChannel.NATIONAL_HOTLINE);
      expect(minsa.source).toContain("MINSA");

      const samu = res.body.contacts.find((c: any) => c.phone === "106");
      expect(samu).toBeDefined();

      const pnp = res.body.contacts.find((c: any) => c.phone === "105");
      expect(pnp).toBeDefined();
    });

    it("5. Incorpora recursos seguros de retorno para el estudiante sin perder la urgencia (RF-CRISIS-03/CA-03)", async () => {
      const res = await request(app.getHttpServer())
        .get("/crisis/guidance")
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentToken}`)
        .expect(200);

      expect(res.body.safeResources).toBeInstanceOf(Array);
      expect(res.body.safeResources.length).toBeGreaterThanOrEqual(2);

      const library = res.body.safeResources.find(
        (r: any) => r.route === "/content/library",
      );
      expect(library).toBeDefined();
      expect(library.title).toContain("Biblioteca");

      const wellbeing = res.body.safeResources.find(
        (r: any) => r.route === "/wellbeing/visit-info",
      );
      expect(wellbeing).toBeDefined();
      expect(wellbeing.title).toContain("Bienestar");
    });
  });

  describe("Resiliencia Extrema y Fallback Incondicional (RNF-DISP-01)", () => {
    it("6. Si la base de datos o el motor de reglas caen, responde incondicionalmente 200 OK con STATIC_HARD_FALLBACK (RNF-DISP-01/CA-01)", async () => {
      simulateDatabaseFailure = true;

      try {
        const res = await request(app.getHttpServer())
          .get("/crisis/guidance")
          .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentToken}`)
          .expect(200);

        expect(res.body.fallbackMode).toBe("HARD_STATIC_FALLBACK");
        expect(res.body.protocolCode).toBe("HARD_STATIC_EMERGENCY_FALLBACK");
        expect(res.body.warningMessage).toContain("RNF-DISP-01");
        expect(res.body.contacts.length).toBeGreaterThanOrEqual(4);
        expect(res.body.safeResources.length).toBeGreaterThanOrEqual(2);
      } finally {
        simulateDatabaseFailure = false;
      }
    });

    it("7. Registra evento de auditoría CRISIS_GUIDANCE_CONSULTED con trazabilidad (RNF-AUD-03)", async () => {
      await request(app.getHttpServer())
        .get("/crisis/guidance")
        .set("Cookie", `${COOKIE_NAMES.SESSION}=${studentToken}`)
        .expect(200);

      const auditEvents = Array.from(inMemoryAudit.values());
      const guidanceEvent = auditEvents.find(
        (e) => e.action === "CRISIS_GUIDANCE_CONSULTED",
      );

      expect(guidanceEvent).toBeDefined();
      expect(guidanceEvent.actorId).toBe(studentId);
      expect(guidanceEvent.entityType).toBe("CrisisGuidance");
    });
  });
});
