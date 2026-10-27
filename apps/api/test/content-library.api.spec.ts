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
  ApiErrorCode,
  COOKIE_NAMES,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";

describe("Content Library API Integration (CM-CNT-006 / RF-CONT-03, RF-CONT-06)", () => {
  let app: INestApplication;

  const studentId = "student-1111-4000-8000-000000000001";
  const studentToken = "token-student-library-32bytes-len";

  const psychologistId = "psycho-2222-4000-8000-000000000002";

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryResources = new Map<string, any>();
  const inMemoryVersions = new Map<string, any>();

  // Resource 1: Published Article about Anxiety
  const res1Id = "res-anxiety-article";
  const ver1Id = "ver-anxiety-pub";

  // Resource 2: Published FAQ about Depression Info
  const res2Id = "res-depression-faq";
  const ver2Id = "ver-depression-pub";

  // Resource 3: Published Exercise about Stress
  const res3Id = "res-stress-exercise";
  const ver3Id = "ver-stress-pub";

  // Resource 4: Draft-only resource (never published)
  const res4Id = "res-draft-only";
  const ver4Id = "ver-draft-only";

  // Resource 5: Archived resource (currentVersionId is null)
  const res5Id = "res-archived-only";
  const ver5Id = "ver-archived-only";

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
      id: "session-student-library",
      userId: studentId,
      tokenHash: hashSessionToken(studentToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(studentId),
    });

    // Setup Res 1
    inMemoryResources.set(res1Id, {
      id: res1Id,
      slug: "guia-practica-ansiedad-examenes",
      category: ContentCategory.ANXIETY,
      resourceType: ContentResourceType.ARTICLE,
      currentVersionId: ver1Id,
      createdAt: new Date("2026-02-01T10:00:00Z"),
      updatedAt: new Date("2026-02-01T12:00:00Z"),
    });
    inMemoryVersions.set(ver1Id, {
      id: ver1Id,
      contentResourceId: res1Id,
      versionNumber: 1,
      title: "Guía práctica para manejar la ansiedad en exámenes",
      summary:
        "Estrategias de respiración diafragmática y reestructuración cognitiva.",
      bodyMarkdown: "## Guía de Ansiedad\nPasos para respirar adecuadamente...",
      sourceReference: "OMS 2023 - Manual de Intervención en Ansiedad",
      status: ContentVersionStatus.PUBLISHED,
      publishedAt: new Date("2026-02-01T12:00:00Z"),
      validFrom: new Date("2026-02-01T12:00:00Z"),
      validTo: null,
      createdByUserId: psychologistId,
    });

    // Setup Res 2
    inMemoryResources.set(res2Id, {
      id: res2Id,
      slug: "preguntas-frecuentes-depresion-universitaria",
      category: ContentCategory.DEPRESSION_INFO,
      resourceType: ContentResourceType.FAQ,
      currentVersionId: ver2Id,
      createdAt: new Date("2026-02-02T10:00:00Z"),
      updatedAt: new Date("2026-02-02T12:00:00Z"),
    });
    inMemoryVersions.set(ver2Id, {
      id: ver2Id,
      contentResourceId: res2Id,
      versionNumber: 1,
      title: "Preguntas frecuentes ante el estado de ánimo decaído",
      summary:
        "Aprende a reconocer síntomas depresivos en la vida universitaria.",
      bodyMarkdown:
        "## Preguntas Frecuentes\n1. ¿Es normal sentirse desmotivado?...",
      sourceReference: "MINSA 2024 - Guía de Práctica Clínica de Depresión",
      status: ContentVersionStatus.PUBLISHED,
      publishedAt: new Date("2026-02-02T12:00:00Z"),
      validFrom: new Date("2026-02-02T12:00:00Z"),
      validTo: null,
      createdByUserId: psychologistId,
    });

    // Setup Res 3
    inMemoryResources.set(res3Id, {
      id: res3Id,
      slug: "ejercicio-calma-y-estres",
      category: ContentCategory.STRESS,
      resourceType: ContentResourceType.EXERCISE,
      currentVersionId: ver3Id,
      createdAt: new Date("2026-02-03T10:00:00Z"),
      updatedAt: new Date("2026-02-03T12:00:00Z"),
    });
    inMemoryVersions.set(ver3Id, {
      id: ver3Id,
      contentResourceId: res3Id,
      versionNumber: 1,
      title: "Ejercicio guiado: Técnicas de calma ante el estrés",
      summary:
        "Pausas activas y ejercicios somáticos de relajación progresiva.",
      bodyMarkdown:
        "## Ejercicio Somático\nBienvenido a esta pausa de relajación...",
      sourceReference: "APA 2022 - Guía de Manejo de Estrés Agudo",
      status: ContentVersionStatus.PUBLISHED,
      publishedAt: new Date("2026-02-03T12:00:00Z"),
      validFrom: new Date("2026-02-03T12:00:00Z"),
      validTo: null,
      createdByUserId: psychologistId,
    });

    // Setup Res 4 (Draft only)
    inMemoryResources.set(res4Id, {
      id: res4Id,
      slug: "recurso-borrador-privado-clinico",
      category: ContentCategory.ANXIETY,
      resourceType: ContentResourceType.ARTICLE,
      currentVersionId: null,
      createdAt: new Date("2026-02-04T10:00:00Z"),
      updatedAt: new Date("2026-02-04T12:00:00Z"),
    });
    inMemoryVersions.set(ver4Id, {
      id: ver4Id,
      contentResourceId: res4Id,
      versionNumber: 1,
      title: "Borrador privado sin publicar",
      summary: "No debe verse en biblioteca pública.",
      bodyMarkdown: "Borrador preliminar...",
      sourceReference: "Fuente borrador",
      status: ContentVersionStatus.DRAFT,
      publishedAt: null,
      validFrom: null,
      validTo: null,
      createdByUserId: psychologistId,
    });

    // Setup Res 5 (Archived only)
    inMemoryResources.set(res5Id, {
      id: res5Id,
      slug: "recurso-antiguo-archivado",
      category: ContentCategory.SYSTEM_HELP,
      resourceType: ContentResourceType.ARTICLE,
      currentVersionId: null,
      createdAt: new Date("2026-01-01T10:00:00Z"),
      updatedAt: new Date("2026-01-02T12:00:00Z"),
    });
    inMemoryVersions.set(ver5Id, {
      id: ver5Id,
      contentResourceId: res5Id,
      versionNumber: 1,
      title: "Artículo archivado fuera de vigencia",
      summary: "Artículo antiguo.",
      bodyMarkdown: "Texto archivado...",
      sourceReference: "MINSA 2018",
      status: ContentVersionStatus.ARCHIVED,
      publishedAt: new Date("2026-01-01T10:00:00Z"),
      validFrom: new Date("2026-01-01T10:00:00Z"),
      validTo: new Date("2026-01-02T10:00:00Z"),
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
        findMany: ({ where, skip, take }: any) => {
          let list = Array.from(inMemoryResources.values());

          if (where.currentVersionId && where.currentVersionId.not === null) {
            list = list.filter((r) => r.currentVersionId !== null);
          }

          if (where.category) {
            list = list.filter((r) => r.category === where.category);
          }

          if (where.resourceType) {
            list = list.filter((r) => r.resourceType === where.resourceType);
          }

          if (where.OR) {
            list = list.filter((r) => {
              const versions = Array.from(inMemoryVersions.values()).filter(
                (v) =>
                  v.contentResourceId === r.id &&
                  v.status === ContentVersionStatus.PUBLISHED,
              );
              // Check slug contains
              const slugMatch = where.OR.some(
                (clause: any) =>
                  clause.slug?.contains &&
                  r.slug
                    .toLowerCase()
                    .includes(clause.slug.contains.toLowerCase()),
              );
              if (slugMatch) return true;

              // Check version title or summary contains
              const versionClause = where.OR.find(
                (clause: any) => clause.versions?.some,
              );
              if (versionClause) {
                const subOR = versionClause.versions.some.OR || [];
                return versions.some((v) =>
                  subOR.some((term: any) => {
                    if (term.title?.contains) {
                      return v.title
                        .toLowerCase()
                        .includes(term.title.contains.toLowerCase());
                    }
                    if (term.summary?.contains) {
                      return v.summary
                        ?.toLowerCase()
                        .includes(term.summary.contains.toLowerCase());
                    }
                    return false;
                  }),
                );
              }
              return false;
            });
          }

          // Sort by updatedAt desc
          list.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

          const paginated = list.slice(
            skip || 0,
            (skip || 0) + (take || list.length),
          );

          return paginated.map((r) => {
            const versions = Array.from(inMemoryVersions.values())
              .filter(
                (v) =>
                  v.contentResourceId === r.id &&
                  v.status === ContentVersionStatus.PUBLISHED,
              )
              .sort((a, b) => b.versionNumber - a.versionNumber)
              .slice(0, 1);
            return {
              ...r,
              versions,
            };
          });
        },
        count: ({ where }: any) => {
          let list = Array.from(inMemoryResources.values());

          if (where.currentVersionId && where.currentVersionId.not === null) {
            list = list.filter((r) => r.currentVersionId !== null);
          }

          if (where.category) {
            list = list.filter((r) => r.category === where.category);
          }

          if (where.resourceType) {
            list = list.filter((r) => r.resourceType === where.resourceType);
          }

          if (where.OR) {
            list = list.filter((r) => {
              const versions = Array.from(inMemoryVersions.values()).filter(
                (v) =>
                  v.contentResourceId === r.id &&
                  v.status === ContentVersionStatus.PUBLISHED,
              );
              const slugMatch = where.OR.some(
                (clause: any) =>
                  clause.slug?.contains &&
                  r.slug
                    .toLowerCase()
                    .includes(clause.slug.contains.toLowerCase()),
              );
              if (slugMatch) return true;

              const versionClause = where.OR.find(
                (clause: any) => clause.versions?.some,
              );
              if (versionClause) {
                const subOR = versionClause.versions.some.OR || [];
                return versions.some((v) =>
                  subOR.some((term: any) => {
                    if (term.title?.contains) {
                      return v.title
                        .toLowerCase()
                        .includes(term.title.contains.toLowerCase());
                    }
                    if (term.summary?.contains) {
                      return v.summary
                        ?.toLowerCase()
                        .includes(term.summary.contains.toLowerCase());
                    }
                    return false;
                  }),
                );
              }
              return false;
            });
          }

          return list.length;
        },
        findUnique: ({ where }: any) => {
          let resource = null;
          if (where.id) {
            resource = inMemoryResources.get(where.id);
          } else if (where.slug) {
            resource = Array.from(inMemoryResources.values()).find(
              (r) => r.slug === where.slug,
            );
          }
          if (!resource) return null;

          const versions = Array.from(inMemoryVersions.values())
            .filter(
              (v) =>
                v.contentResourceId === resource.id &&
                v.status === ContentVersionStatus.PUBLISHED,
            )
            .sort((a, b) => b.versionNumber - a.versionNumber)
            .slice(0, 1);

          return {
            ...resource,
            versions,
          };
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
    app.use(express.json({ limit: "100kb" }));
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  describe("GET /content/library (CM-CNT-006 / RF-CONT-03)", () => {
    it("permite el acceso a visitantes anónimos sin autenticación (200 OK)", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library")
        .expect(200);

      expect(response.body).toHaveProperty("items");
      expect(response.body).toHaveProperty("total", 3);
      expect(response.body).toHaveProperty("page", 1);
      expect(response.body).toHaveProperty("limit", 20);
      expect(response.body).toHaveProperty("totalPages", 1);
      expect(response.body.items).toHaveLength(3);
    });

    it("permite el acceso a estudiantes autenticados con sesión activa (200 OK)", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library")
        .set("Cookie", [`${COOKIE_NAMES.SESSION}=${studentToken}`])
        .expect(200);

      expect(response.body.items).toHaveLength(3);
    });

    it("aísla borradores y archivados: solo muestra recursos con versiones vigentes PUBLISHED", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library")
        .expect(200);

      const slugs = response.body.items.map((item: any) => item.slug);
      expect(slugs).toContain("guia-practica-ansiedad-examenes");
      expect(slugs).toContain("preguntas-frecuentes-depresion-universitaria");
      expect(slugs).toContain("ejercicio-calma-y-estres");

      // No deben aparecer ni el borrador (res-draft-only) ni el archivado (res-archived-only)
      expect(slugs).not.toContain("recurso-borrador-privado-clinico");
      expect(slugs).not.toContain("recurso-antiguo-archivado");

      // Todas las versiones devueltas deben estar en estado PUBLISHED con fuente verificable
      response.body.items.forEach((item: any) => {
        expect(item.currentVersion.status).toBe(ContentVersionStatus.PUBLISHED);
        expect(item.currentVersion.sourceReference).toBeTruthy();
      });
    });

    it("filtra el catálogo por categoría clínica (category=ANXIETY)", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library?category=ANXIETY")
        .expect(200);

      expect(response.body.total).toBe(1);
      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].slug).toBe(
        "guia-practica-ansiedad-examenes",
      );
      expect(response.body.items[0].category).toBe(ContentCategory.ANXIETY);
    });

    it("filtra el catálogo por tipo de recurso (resourceType=EXERCISE)", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library?resourceType=EXERCISE")
        .expect(200);

      expect(response.body.total).toBe(1);
      expect(response.body.items).toHaveLength(1);
      expect(response.body.items[0].slug).toBe("ejercicio-calma-y-estres");
      expect(response.body.items[0].resourceType).toBe(
        ContentResourceType.EXERCISE,
      );
    });

    it("busca coincidencias textuales mediante parámetro 'q' en título o resumen", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library?q=respiraci%C3%B3n")
        .expect(200);

      expect(response.body.total).toBe(1);
      expect(response.body.items[0].slug).toBe(
        "guia-practica-ansiedad-examenes",
      );
    });

    it("aplica paginación correctamente (page=1, limit=2)", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library?page=1&limit=2")
        .expect(200);

      expect(response.body.page).toBe(1);
      expect(response.body.limit).toBe(2);
      expect(response.body.total).toBe(3);
      expect(response.body.totalPages).toBe(2);
      expect(response.body.items).toHaveLength(2);
    });

    it("rechaza parámetros inválidos con 400 VALIDATION_ERROR si la categoría no existe", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library?category=CATEGORIA_FALSA")
        .expect(400);

      expect(response.body.error.code).toBe(ApiErrorCode.VALIDATION_ERROR);
    });

    it("rechaza límites superiores a 100 con 400 VALIDATION_ERROR", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library?limit=999")
        .expect(400);

      expect(response.body.error.code).toBe(ApiErrorCode.VALIDATION_ERROR);
    });
  });

  describe("GET /content/library/:slug (CM-CNT-006 / RF-CONT-03, RF-CONT-06)", () => {
    it("retorna el detalle completo de un recurso publicado con su cuerpo Markdown y fuente", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library/guia-practica-ansiedad-examenes")
        .expect(200);

      expect(response.body).toHaveProperty(
        "slug",
        "guia-practica-ansiedad-examenes",
      );
      expect(response.body).toHaveProperty("category", ContentCategory.ANXIETY);
      expect(response.body).toHaveProperty(
        "resourceType",
        ContentResourceType.ARTICLE,
      );
      expect(response.body.version).toHaveProperty(
        "title",
        "Guía práctica para manejar la ansiedad en exámenes",
      );
      expect(response.body.version.bodyMarkdown).toContain(
        "## Guía de Ansiedad",
      );
      expect(response.body.version.sourceReference).toBe(
        "OMS 2023 - Manual de Intervención en Ansiedad",
      );
      expect(response.body.version.publishedAt).toBeTruthy();
    });

    it("retorna 404 si el slug no existe", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library/slug-inexistente-xyz")
        .expect(404);

      expect(response.body.error.message).toContain("no encontrado");
    });

    it("retorna 404 para recursos que solo están en borrador DRAFT (aislamiento estricto RF-CONT-03)", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library/recurso-borrador-privado-clinico")
        .expect(404);

      expect(response.body.error.message).toContain(
        "no encontrado o no disponible",
      );
    });

    it("retorna 404 para recursos archivados que no tienen versión publicada", async () => {
      const response = await request(app.getHttpServer())
        .get("/content/library/recurso-antiguo-archivado")
        .expect(404);

      expect(response.body.error.message).toContain(
        "no encontrado o no disponible",
      );
    });
  });
});
