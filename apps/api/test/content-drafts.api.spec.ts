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
  ContentCategory,
  ContentResourceType,
  ContentVersionStatus,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";
import { generateCsrfToken } from "../src/common/security/cookies/cookie-security.js";

describe("Content Drafts HTTP API Integration (CM-CNT-002 / RF-CONT-03, HU-CONT-01)", () => {
  let app: INestApplication;

  const studentId = "11111111-1111-4000-8000-000000000001";
  const studentToken = "token-student-content-draft-32bytes";

  const psychologistId = "22222222-2222-4000-8000-000000000002";
  const psychologistToken = "token-psycho-content-draft-32bytes";

  const validCsrfToken = generateCsrfToken();

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryResources = new Map<string, any>();
  const inMemoryVersions = new Map<string, any>();
  const inMemoryAudit: any[] = [];

  beforeAll(async () => {
    const pwHash = await hashPassword("Segura2026!Password");

    inMemoryUsers.set(studentId, {
      id: studentId,
      email: "estudiante@unsch.edu.pe",
      fullName: "Estudiante de Prueba",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });

    inMemoryUsers.set(psychologistId, {
      id: psychologistId,
      email: "psicologo@unsch.edu.pe",
      fullName: "Lic. Psicólogo UNSCH",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.PSYCHOLOGIST, name: "Psicólogo" } }],
    });

    inMemorySessions.set(hashSessionToken(studentToken), {
      id: "session-student",
      userId: studentId,
      tokenHash: hashSessionToken(studentToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(studentId),
    });

    inMemorySessions.set(hashSessionToken(psychologistToken), {
      id: "session-psycho",
      userId: psychologistId,
      tokenHash: hashSessionToken(psychologistToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(psychologistId),
    });

    const mockPrismaService = {
      user: {
        findUnique: ({ where }: any) => {
          if (where.id) return inMemoryUsers.get(where.id) || null;
          if (where.email) {
            for (const u of inMemoryUsers.values()) {
              if (u.email === where.email) return u;
            }
          }
          return null;
        },
      },
      session: {
        findUnique: ({ where }: any) => {
          const session = inMemorySessions.get(where.tokenHash);
          if (!session) return null;
          const user = inMemoryUsers.get(session.userId);
          return { ...session, user };
        },
        update: ({ where, data }: any) => {
          const session = inMemorySessions.get(where.tokenHash);
          if (session) Object.assign(session, data);
          return session;
        },
      },
      contentResource: {
        findUnique: ({ where }: any) => {
          if (where.id) return inMemoryResources.get(where.id) || null;
          if (where.slug) {
            for (const r of inMemoryResources.values()) {
              if (r.slug === where.slug) return r;
            }
          }
          return null;
        },
        create: ({ data }: any) => {
          const created = {
            id: `res-${Date.now()}-${Math.random().toString(36).substring(7)}`,
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          inMemoryResources.set(created.id, created);
          return created;
        },
        findMany: () => Array.from(inMemoryResources.values()),
      },
      contentVersion: {
        findUnique: ({ where }: any) => {
          const version = inMemoryVersions.get(where.id);
          if (!version) return null;
          const resource = inMemoryResources.get(version.contentResourceId);
          return { ...version, resource };
        },
        findFirst: ({ where }: any) => {
          const versions = Array.from(inMemoryVersions.values()).filter(
            (v) => v.contentResourceId === where.contentResourceId,
          );
          if (versions.length === 0) return null;
          versions.sort((a, b) => b.versionNumber - a.versionNumber);
          return versions[0];
        },
        create: ({ data }: any) => {
          const created = {
            id: `ver-${Date.now()}-${Math.random().toString(36).substring(7)}`,
            ...data,
            createdAt: new Date(),
          };
          inMemoryVersions.set(created.id, created);
          return created;
        },
        update: ({ where, data }: any) => {
          const version = inMemoryVersions.get(where.id);
          if (!version) return null;
          Object.assign(version, data);
          return version;
        },
        findMany: ({ where }: any) => {
          let list = Array.from(inMemoryVersions.values());
          if (where?.status?.in) {
            list = list.filter((v) => where.status.in.includes(v.status));
          }
          return list.map((v) => ({
            ...v,
            resource: inMemoryResources.get(v.contentResourceId),
          }));
        },
      },
      auditEvent: {
        create: ({ data }: any) => {
          const event = { id: `audit-${Date.now()}`, ...data };
          inMemoryAudit.push(event);
          return event;
        },
      },
      $transaction: async (fn: any) => fn(mockPrismaService),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.use(express.json());
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  describe("1. Control de Acceso y Aislamiento de Estudiantes (RF-CONT-03/CA-01)", () => {
    it("POST /content/drafts sin autenticación retorna 401 Unauthorized", async () => {
      const response = await request(app.getHttpServer())
        .post("/content/drafts")
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [`${COOKIE_NAMES.CSRF}=${validCsrfToken}`])
        .send({
          slug: "ansiedad-general",
          category: ContentCategory.ANXIETY,
          resourceType: ContentResourceType.ARTICLE,
          title: "Manejo de ansiedad",
          bodyMarkdown: "Cuerpo...",
          sourceReference: "Fuente clínica",
        });

      expect(response.status).toBe(401);
    });

    it("POST /content/drafts con rol STUDENT retorna 403 Forbidden", async () => {
      const response = await request(app.getHttpServer())
        .post("/content/drafts")
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          slug: "ansiedad-general",
          category: ContentCategory.ANXIETY,
          resourceType: ContentResourceType.ARTICLE,
          title: "Manejo de ansiedad",
          bodyMarkdown: "Cuerpo...",
          sourceReference: "Fuente clínica",
        });

      expect(response.status).toBe(403);
    });

    it("GET /content/drafts con rol STUDENT retorna 403 Forbidden (RF-CONT-03/CA-01)", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/drafts")
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`]);

      expect(response.status).toBe(403);
    });
  });

  describe("2. Creación Exitosa de Borrador por Psicólogo (RF-CONT-03/CA-02, HU-CONT-01/CA-01)", () => {
    let createdResourceId: string;
    let createdVersionId: string;

    it("rechaza si falta la fuente bibliográfica o clínica obligatoria (RF-CONT-06/CA-01)", async () => {
      const response = await request(app.getHttpServer())
        .post("/content/drafts")
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          slug: "tecnicas-respiracion",
          category: ContentCategory.ANXIETY,
          resourceType: ContentResourceType.ARTICLE,
          title: "Respiración diafragmática",
          bodyMarkdown: "Inhala...",
          sourceReference: "   ", // VACÍA
        });

      expect(response.status).toBe(400);
      expect(response.body.error.fieldErrors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: "sourceReference" }),
        ]),
      );
    });

    it("crea el recurso y la primera versión borrador con estado DRAFT (RF-CONT-03/CA-02)", async () => {
      const response = await request(app.getHttpServer())
        .post("/content/drafts")
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          slug: "tecnicas-respiracion",
          category: ContentCategory.ANXIETY,
          resourceType: ContentResourceType.ARTICLE,
          title: "Técnicas de respiración diafragmática para la calma",
          summary:
            "Pautas de apoyo psicofisiológico ante episodios de alta activación",
          bodyMarkdown:
            "## Introducción\n\nLa respiración abdominal activa el nervio vago...",
          sourceReference:
            "Guía de Práctica Clínica de Ansiedad (MINSA 2023, Lima)",
        });

      expect(response.status).toBe(201);
      expect(response.body.resource.slug).toBe("tecnicas-respiracion");
      expect(response.body.version.versionNumber).toBe(1);
      expect(response.body.version.status).toBe(ContentVersionStatus.DRAFT);
      expect(response.body.version.createdByUserId).toBe(psychologistId);

      createdResourceId = response.body.resource.id;
      createdVersionId = response.body.version.id;
    });

    it("un estudiante no puede consultar la versión borrador recién creada (RF-CONT-03/CA-01)", async () => {
      const response = await request(app.getHttpServer())
        .get(`/content/versions/${createdVersionId}`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`]);

      expect(response.status).toBe(403);
    });

    it("el psicólogo sí puede consultar el borrador", async () => {
      const response = await request(app.getHttpServer())
        .get(`/content/versions/${createdVersionId}`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${psychologistToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.id).toBe(createdVersionId);
      expect(response.body.status).toBe(ContentVersionStatus.DRAFT);
    });

    it("permite al psicólogo actualizar el borrador mediante PATCH (RF-CONT-03)", async () => {
      const response = await request(app.getHttpServer())
        .patch(`/content/versions/${createdVersionId}`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          title:
            "Técnicas de respiración diafragmática para la calma (Actualizado)",
          bodyMarkdown: "## Contenido ampliado...",
        });

      expect(response.status).toBe(200);
      expect(response.body.title).toBe(
        "Técnicas de respiración diafragmática para la calma (Actualizado)",
      );
    });

    it("crea una segunda versión incremental (v2) para el mismo recurso", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/resources/${createdResourceId}/versions`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          title: "Técnicas de respiración diafragmática v2",
          bodyMarkdown: "Versión mejorada...",
          sourceReference: "Referencia actualizada 2024",
        });

      expect(response.status).toBe(201);
      expect(response.body.versionNumber).toBe(2);
      expect(response.body.status).toBe(ContentVersionStatus.DRAFT);
    });
  });

  describe("3. Inmutabilidad de Versiones Publicadas (RNF-MOD-05)", () => {
    it("PATCH sobre una versión PUBLISHED retorna 400 Bad Request", async () => {
      const pubVersionId = "ver-published-123";
      inMemoryVersions.set(pubVersionId, {
        id: pubVersionId,
        contentResourceId: "res-1",
        versionNumber: 1,
        title: "Artículo ya publicado",
        status: ContentVersionStatus.PUBLISHED,
      });

      const response = await request(app.getHttpServer())
        .patch(`/content/versions/${pubVersionId}`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          title: "Intento ilegal de mutar versión publicada",
        });

      expect(response.status).toBe(400);
      expect(JSON.stringify(response.body)).toContain("inmutable");
    });
  });
});
