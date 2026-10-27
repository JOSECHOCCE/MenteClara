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

describe("Content Publishing and Archiving API Integration (CM-CNT-004 / RNF-MOD-05, RF-CONT-03)", () => {
  let app: INestApplication;

  const studentId = "11111111-1111-4000-8000-000000000001";
  const studentToken = "token-student-publish-32bytes-long";

  const psychologistId = "22222222-2222-4000-8000-000000000002";
  const psychologistToken = "token-psycho-publish-32bytes-long";

  const validCsrfToken = generateCsrfToken();

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryResources = new Map<string, any>();
  const inMemoryVersions = new Map<string, any>();
  const inMemoryAudit: any[] = [];

  const resourceId = "res-test-publish-replace";
  const v1Id = "ver-test-v1-published";
  const v2Id = "ver-test-v2-approved";
  const draftId = "ver-test-v3-draft";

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

    // Estado inicial: Recurso con v1 en PUBLISHED
    inMemoryResources.set(resourceId, {
      id: resourceId,
      slug: "manejo-estres-evaluaciones",
      category: ContentCategory.STRESS,
      resourceType: ContentResourceType.ARTICLE,
      currentVersionId: v1Id,
    });

    inMemoryVersions.set(v1Id, {
      id: v1Id,
      contentResourceId: resourceId,
      versionNumber: 1,
      title: "Manejo del estrés ante evaluaciones académicas v1",
      bodyMarkdown: "## Contenido v1...",
      sourceReference: "MINSA 2023",
      status: ContentVersionStatus.PUBLISHED,
      publishedAt: new Date("2026-01-01T00:00:00Z"),
      validFrom: new Date("2026-01-01T00:00:00Z"),
      validTo: null,
      createdByUserId: psychologistId,
    });

    // Versión 2 aprobada pero pendiente de publicar
    inMemoryVersions.set(v2Id, {
      id: v2Id,
      contentResourceId: resourceId,
      versionNumber: 2,
      title: "Manejo del estrés ante evaluaciones académicas v2 Actualizada",
      bodyMarkdown: "## Contenido v2 mejorado...",
      sourceReference: "MINSA 2024 / OMS 2024",
      status: ContentVersionStatus.APPROVED,
      approvedByUserId: "reviewer-uuid",
      createdByUserId: psychologistId,
    });

    // Versión 3 en borrador (no aprobada)
    inMemoryVersions.set(draftId, {
      id: draftId,
      contentResourceId: resourceId,
      versionNumber: 3,
      title: "Borrador sin aprobación",
      bodyMarkdown: "## Contenido borrador...",
      sourceReference: "Fuente borrador",
      status: ContentVersionStatus.DRAFT,
      createdByUserId: psychologistId,
    });

    const mockPrismaService = {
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
      contentResource: {
        findUnique: ({ where }: any) => {
          if (where.id) return inMemoryResources.get(where.id) || null;
          return null;
        },
        update: ({ where, data }: any) => {
          const res = inMemoryResources.get(where.id);
          if (!res) return null;
          Object.assign(res, data, { updatedAt: new Date() });
          return res;
        },
      },
      contentVersion: {
        findUnique: ({ where }: any) => {
          const version = inMemoryVersions.get(where.id);
          if (!version) return null;
          return {
            ...version,
            resource: inMemoryResources.get(version.contentResourceId),
          };
        },
        findMany: ({ where }: any) => {
          return Array.from(inMemoryVersions.values()).filter((v) => {
            if (
              where.contentResourceId &&
              v.contentResourceId !== where.contentResourceId
            ) {
              return false;
            }
            if (where.status && v.status !== where.status) {
              return false;
            }
            return true;
          });
        },
        update: ({ where, data }: any) => {
          const version = inMemoryVersions.get(where.id);
          if (!version) return null;
          Object.assign(version, data, { updatedAt: new Date() });
          return version;
        },
      },
      auditEvent: {
        create: ({ data }: any) => {
          const entry = { id: `audit-${inMemoryAudit.length + 1}`, ...data };
          inMemoryAudit.push(entry);
          return entry;
        },
      },
      $transaction: async (fnOrArray: any) => {
        if (typeof fnOrArray === "function") {
          return fnOrArray(mockPrismaService);
        }
        return Promise.all(fnOrArray);
      },
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(express.json({ limit: "100kb" }));
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  describe("POST /content/versions/:versionId/publish (CM-CNT-004)", () => {
    it("rechaza peticiones sin autenticación (401 Unauthorized)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${v2Id}/publish`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [`${COOKIE_NAMES.CSRF}=${validCsrfToken}`]);

      expect(response.status).toBe(401);
    });

    it("rechaza si el rol es estudiante (403 Forbidden)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${v2Id}/publish`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ]);

      expect(response.status).toBe(403);
    });

    it("rechaza publicar una versión que no esté en estado APPROVED (400 Bad Request)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${draftId}/publish`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ]);

      expect(response.status).toBe(400);
      expect(response.body.error.message).toContain(
        "Solo las versiones formalmente en estado APPROVED",
      );
    });

    it("publica con éxito la versión APPROVED, archiva atómicamente la versión v1 y actualiza currentVersionId (200 OK)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${v2Id}/publish`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          validFrom: "2026-03-01T00:00:00.000Z",
        });

      expect(response.status).toBe(200);
      expect(response.body.version.status).toBe(ContentVersionStatus.PUBLISHED);
      expect(response.body.version.publishedAt).toBeDefined();
      expect(response.body.resource.currentVersionId).toBe(v2Id);

      // Verificar que la versión anterior v1 fue archivada atómicamente
      const v1Stored = inMemoryVersions.get(v1Id);
      expect(v1Stored.status).toBe(ContentVersionStatus.ARCHIVED);
      expect(v1Stored.archivedAt).toBeDefined();
      expect(v1Stored.validTo).toBeDefined();
    });

    it("RF-CONT-03/CA-01: estudiante ahora PUEDE consultar la nueva versión PUBLISHED v2 (200 OK)", async () => {
      const response = await request(app.getHttpServer())
        .get(`/content/versions/${v2Id}`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.id).toBe(v2Id);
      expect(response.body.status).toBe(ContentVersionStatus.PUBLISHED);
    });

    it("RF-CONT-03/CA-01: estudiante NO puede consultar la versión v1 que ahora está ARCHIVED (403 Forbidden)", async () => {
      const response = await request(app.getHttpServer())
        .get(`/content/versions/${v1Id}`)
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`]);

      expect(response.status).toBe(403);
    });
  });

  describe("POST /content/versions/:versionId/archive (CM-CNT-004)", () => {
    it("prohíbe archivar a usuarios con rol estudiante (403 Forbidden)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${v2Id}/archive`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ]);

      expect(response.status).toBe(403);
    });

    it("archiva la versión v2 activa y desvincula currentVersionId del recurso (200 OK)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${v2Id}/archive`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ]);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe(ContentVersionStatus.ARCHIVED);
      expect(response.body.archivedAt).toBeDefined();

      const resourceStored = inMemoryResources.get(resourceId);
      expect(resourceStored.currentVersionId).toBeNull();
    });

    it("rechaza si la versión ya se encuentra archivada (400 Bad Request)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${v2Id}/archive`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ]);

      expect(response.status).toBe(400);
      expect(response.body.error.message).toContain(
        "La versión ya se encuentra archivada",
      );
    });
  });
});
