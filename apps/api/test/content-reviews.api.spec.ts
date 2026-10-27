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
  ContentReviewDecision,
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";
import { generateCsrfToken } from "../src/common/security/cookies/cookie-security.js";

describe("Content Reviews HTTP API Integration (CM-CNT-003: Revisión y Aprobación Clínica)", () => {
  let app: INestApplication;

  const studentId = "11111111-1111-4000-8000-000000000001";
  const studentToken = "token-student-review-32bytes-long";

  const psychologistId = "22222222-2222-4000-8000-000000000002";
  const psychologistToken = "token-psycho-review-32bytes-long";

  const clinicalReviewerId = "33333333-3333-4000-8000-000000000003";
  const clinicalReviewerToken = "token-reviewer-review-32bytes-long";

  const validCsrfToken = generateCsrfToken();

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryResources = new Map<string, any>();
  const inMemoryVersions = new Map<string, any>();
  const inMemoryReviews = new Map<string, any>();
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

    inMemoryUsers.set(clinicalReviewerId, {
      id: clinicalReviewerId,
      email: "revisor.clinico@unsch.edu.pe",
      fullName: "Dra. Revisor Clínico UNSCH",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [
        { role: { code: UserRole.CLINICAL_REVIEWER, name: "Revisor Clínico" } },
      ],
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

    inMemorySessions.set(hashSessionToken(clinicalReviewerToken), {
      id: "session-reviewer",
      userId: clinicalReviewerId,
      tokenHash: hashSessionToken(clinicalReviewerToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(clinicalReviewerId),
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
          if (where.slug) {
            for (const r of inMemoryResources.values()) {
              if (r.slug === where.slug) return r;
            }
          }
          return null;
        },
        create: ({ data }: any) => {
          const id =
            data.id ||
            `res-${Date.now()}-${Math.random().toString(36).substring(7)}`;
          const resource = {
            id,
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          inMemoryResources.set(id, resource);
          return resource;
        },
      },
      contentVersion: {
        findUnique: ({ where }: any) => {
          if (where.id) return inMemoryVersions.get(where.id) || null;
          return null;
        },
        create: ({ data }: any) => {
          const id =
            data.id ||
            `ver-${Date.now()}-${Math.random().toString(36).substring(7)}`;
          const version = {
            id,
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          inMemoryVersions.set(id, version);
          return version;
        },
        update: ({ where, data }: any) => {
          const version = inMemoryVersions.get(where.id);
          if (!version) return null;
          Object.assign(version, data, { updatedAt: new Date() });
          return version;
        },
        findMany: ({ where }: any) => {
          return Array.from(inMemoryVersions.values()).filter((v) => {
            if (where?.status?.in && !where.status.in.includes(v.status)) {
              return false;
            }
            return true;
          });
        },
      },
      contentReview: {
        create: ({ data }: any) => {
          const id =
            data.id ||
            `rev-${Date.now()}-${Math.random().toString(36).substring(7)}`;
          const review = {
            id,
            ...data,
            reviewedAt: new Date(),
          };
          inMemoryReviews.set(id, review);
          return review;
        },
        findMany: ({ where }: any) => {
          return Array.from(inMemoryReviews.values())
            .filter((r) => r.contentVersionId === where?.contentVersionId)
            .map((r) => ({
              ...r,
              reviewer: inMemoryUsers.get(r.reviewerUserId),
            }));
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
    if (app) {
      await app.close();
    }
  });

  describe("POST /content/versions/:versionId/submit-review (CM-CNT-003)", () => {
    let testVersionId: string;

    beforeAll(() => {
      const resId = "res-test-submit-review";
      inMemoryResources.set(resId, {
        id: resId,
        slug: "guia-regulacion-emocional",
        category: ContentCategory.STRESS,
        resourceType: ContentResourceType.ARTICLE,
      });

      testVersionId = "ver-test-draft-submit";
      inMemoryVersions.set(testVersionId, {
        id: testVersionId,
        contentResourceId: resId,
        versionNumber: 1,
        title: "Técnicas de regulación emocional",
        bodyMarkdown: "## Contenido...",
        sourceReference: "MINSA 2024",
        status: ContentVersionStatus.DRAFT,
        createdByUserId: psychologistId,
      });
    });

    it("rechaza si la petición no está autenticada (401 Unauthorized)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${testVersionId}/submit-review`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [`${COOKIE_NAMES.CSRF}=${validCsrfToken}`]);

      expect(response.status).toBe(401);
    });

    it("rechaza si el usuario es un estudiante (403 Forbidden)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${testVersionId}/submit-review`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ]);

      expect(response.status).toBe(403);
    });

    it("permite al psicólogo autor postular el borrador a revisión clínica (200 OK)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${testVersionId}/submit-review`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ]);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe(ContentVersionStatus.IN_REVIEW);
      expect(inMemoryVersions.get(testVersionId).status).toBe(
        ContentVersionStatus.IN_REVIEW,
      );
    });

    it("rechaza con 400 Bad Request si la versión ya se encuentra en IN_REVIEW", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${testVersionId}/submit-review`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ]);

      expect(response.status).toBe(400);
      expect(response.body.error.message).toContain(
        "Solo las versiones en estado DRAFT o CHANGES_REQUESTED",
      );
    });
  });

  describe("POST /content/versions/:versionId/review (CM-CNT-003)", () => {
    let reviewVersionId: string;

    beforeAll(() => {
      const resId = "res-test-clinical-review";
      inMemoryResources.set(resId, {
        id: resId,
        slug: "guia-sueno-saludable",
        category: ContentCategory.SLEEP,
        resourceType: ContentResourceType.ARTICLE,
      });

      reviewVersionId = "ver-test-in-review";
      inMemoryVersions.set(reviewVersionId, {
        id: reviewVersionId,
        contentResourceId: resId,
        versionNumber: 1,
        title: "Pautas de sueño saludable",
        bodyMarkdown: "## Contenido...",
        sourceReference: "OMS 2024",
        status: ContentVersionStatus.IN_REVIEW,
        createdByUserId: psychologistId, // Creado por el psicólogo
      });
    });

    it("prohíbe la autorrevisión del autor aunque tenga privilegios profesionales (400 Bad Request)", async () => {
      // El psicólogo autor intenta evaluar su propio contenido
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${reviewVersionId}/review`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          decision: ContentReviewDecision.APPROVED,
          comments: "Intento de auto-aprobarme",
        });

      // El rol PSYCHOLOGIST no está en @Roles(CLINICAL_REVIEWER, ADMIN) -> 403 Forbidden
      expect(response.status).toBe(403);
    });

    it("rechaza si el revisor no incluye observaciones al solicitar cambios (400 Bad Request)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${reviewVersionId}/review`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${clinicalReviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          decision: ContentReviewDecision.CHANGES_REQUESTED,
          comments: "", // Vacío
        });

      expect(response.status).toBe(400);
      expect(response.body.error.fieldErrors).toBeDefined();
    });

    it("permite a un revisor clínico solicitar cambios formalmente (200 OK)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${reviewVersionId}/review`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${clinicalReviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          decision: ContentReviewDecision.CHANGES_REQUESTED,
          comments: "Incluir recomendaciones sobre desconexión de pantallas",
        });

      expect(response.status).toBe(200);
      expect(response.body.version.status).toBe(
        ContentVersionStatus.CHANGES_REQUESTED,
      );
      expect(response.body.review.decision).toBe(
        ContentReviewDecision.CHANGES_REQUESTED,
      );
    });

    it("permite al autor reenviar a revisión tras cambios solicitados (200 OK)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${reviewVersionId}/submit-review`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${psychologistToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ]);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe(ContentVersionStatus.IN_REVIEW);
    });

    it("aprueba la versión por el revisor clínico asignando approvedByUserId (200 OK)", async () => {
      const response = await request(app.getHttpServer())
        .post(`/content/versions/${reviewVersionId}/review`)
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${clinicalReviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .send({
          decision: ContentReviewDecision.APPROVED,
          comments: "Contenido validado y listo para publicación institucional",
        });

      expect(response.status).toBe(200);
      expect(response.body.version.status).toBe(ContentVersionStatus.APPROVED);
      expect(response.body.version.approvedByUserId).toBe(clinicalReviewerId);
      expect(response.body.review.decision).toBe(
        ContentReviewDecision.APPROVED,
      );
    });
  });

  describe("GET /content/versions/:versionId/reviews (CM-CNT-003)", () => {
    it("prohíbe el acceso a revisiones clínicas a estudiantes (403 Forbidden)", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/versions/ver-test-in-review/reviews")
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`]);

      expect(response.status).toBe(403);
    });

    it("permite consultar el historial de revisiones a personal clínico (200 OK)", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/versions/ver-test-in-review/reviews")
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${clinicalReviewerToken}`]);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThanOrEqual(2);
      expect(response.body[0].decision).toBeDefined();
    });
  });
});
