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
  COOKIE_NAMES,
  CSRF_HEADER_NAME,
  hashPassword,
  hashSessionToken,
} from "@campusmente/contracts";

describe("Crisis Protocol and Emergency Contacts API Integration (CM-CRI-001 / RF-CRISIS-04, RF-CRISIS-07, HU-CRISIS-02, HU-CRISIS-03)", () => {
  let app: INestApplication;
  const validCsrfToken = "valid-csrf-token-crisis-32bytes";

  const studentId = "student-crisis-1111";
  const studentToken = "token-student-crisis-32bytes-len";

  const adminId = "admin-crisis-2222";
  const adminToken = "token-admin-crisis-32bytes-len";

  const reviewerId = "reviewer-crisis-3333";
  const reviewerToken = "token-reviewer-crisis-32bytes-len";

  const inMemoryUsers = new Map<string, any>();
  const inMemorySessions = new Map<string, any>();
  const inMemoryProtocols = new Map<string, any>();
  const inMemoryVersions = new Map<string, any>();
  const inMemoryContacts = new Map<string, any>();

  beforeAll(async () => {
    const pwHash = await hashPassword("Segura2026!Password");

    inMemoryUsers.set(studentId, {
      id: studentId,
      email: "alumno@unsch.edu.pe",
      fullName: "Estudiante UNSCH",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.STUDENT, name: "Estudiante" } }],
    });
    inMemorySessions.set(hashSessionToken(studentToken), {
      id: "session-student-crisis",
      userId: studentId,
      tokenHash: hashSessionToken(studentToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(studentId),
    });

    inMemoryUsers.set(adminId, {
      id: adminId,
      email: "admin@unsch.edu.pe",
      fullName: "Administrador Sistema",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [{ role: { code: UserRole.ADMIN, name: "Administrador" } }],
    });
    inMemorySessions.set(hashSessionToken(adminToken), {
      id: "session-admin-crisis",
      userId: adminId,
      tokenHash: hashSessionToken(adminToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(adminId),
    });

    inMemoryUsers.set(reviewerId, {
      id: reviewerId,
      email: "revisor@unsch.edu.pe",
      fullName: "Dra. Revisor Clínico UNSCH",
      passwordHash: pwHash,
      status: AccountStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      userRoles: [
        { role: { code: UserRole.CLINICAL_REVIEWER, name: "Revisor Clínico" } },
      ],
    });
    inMemorySessions.set(hashSessionToken(reviewerToken), {
      id: "session-reviewer-crisis",
      userId: reviewerId,
      tokenHash: hashSessionToken(reviewerToken),
      isValid: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      lastActivityAt: new Date(),
      user: inMemoryUsers.get(reviewerId),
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
        create: async ({ data }: any) => ({
          id: `audit-${Date.now()}`,
          ...data,
          createdAt: new Date(),
        }),
      },
      crisisProtocol: {
        findUnique: ({ where }: any) => {
          if (where.id) {
            const p = inMemoryProtocols.get(where.id);
            if (!p) return null;
            const versions = Array.from(inMemoryVersions.values())
              .filter((v: any) => v.protocolId === p.id)
              .map((v: any) => ({
                ...v,
                contacts: Array.from(inMemoryContacts.values()).filter(
                  (c: any) => c.protocolVersionId === v.id,
                ),
              }));
            return { ...p, versions };
          }
          if (where.code) {
            return (
              Array.from(inMemoryProtocols.values()).find(
                (p: any) => p.code === where.code,
              ) || null
            );
          }
          return null;
        },
        findMany: () => {
          return Array.from(inMemoryProtocols.values()).map((p: any) => ({
            ...p,
            versions: Array.from(inMemoryVersions.values())
              .filter((v: any) => v.protocolId === p.id)
              .map((v: any) => ({
                ...v,
                contacts: Array.from(inMemoryContacts.values()).filter(
                  (c: any) => c.protocolVersionId === v.id,
                ),
              })),
          }));
        },
        create: ({ data }: any) => {
          const id = `protocol-${Date.now()}`;
          const protocol = {
            id,
            code: data.code,
            title: data.title,
            description: data.description || null,
            currentVersionId: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          inMemoryProtocols.set(id, protocol);

          if (data.versions?.create) {
            const vData = data.versions.create;
            const versionId = `version-${Date.now()}-1`;
            const version = {
              id: versionId,
              protocolId: id,
              versionNumber: vData.versionNumber,
              title: vData.title,
              generalGuidance: vData.generalGuidance,
              immediateSteps: vData.immediateSteps,
              sourceReference: vData.sourceReference,
              isDemo: Boolean(vData.isDemo),
              status: vData.status,
              createdByUserId: vData.createdByUserId,
              approvedByUserId: null,
              validFrom: null,
              validTo: null,
              publishedAt: null,
              archivedAt: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
            inMemoryVersions.set(versionId, version);

            const contactsCreated: any[] = [];
            if (vData.contacts?.create) {
              for (const cData of vData.contacts.create) {
                const contactId = `contact-${Date.now()}-${contactsCreated.length + 1}`;
                const contact = {
                  id: contactId,
                  protocolVersionId: versionId,
                  name: cData.name,
                  phone: cData.phone,
                  secondaryPhone: cData.secondaryPhone || null,
                  channelType: cData.channelType,
                  availability: cData.availability,
                  address: cData.address || null,
                  free: cData.free ?? true,
                  source: cData.source,
                  validatedAt: cData.validatedAt || null,
                  validatedByUserId: cData.validatedByUserId || null,
                  isDemo: Boolean(cData.isDemo),
                  priorityOrder: cData.priorityOrder || 0,
                  isActive: cData.isActive ?? true,
                  createdAt: new Date(),
                  updatedAt: new Date(),
                };
                inMemoryContacts.set(contactId, contact);
                contactsCreated.push(contact);
              }
            }

            return {
              ...protocol,
              versions: [{ ...version, contacts: contactsCreated }],
            };
          }

          return protocol;
        },
        update: ({ where, data }: any) => {
          const protocol = inMemoryProtocols.get(where.id);
          if (protocol) {
            Object.assign(protocol, data);
            return protocol;
          }
          return null;
        },
      },
      crisisProtocolVersion: {
        findUnique: ({ where, include }: any) => {
          const v = inMemoryVersions.get(where.id);
          if (!v) return null;
          const contacts = Array.from(inMemoryContacts.values()).filter(
            (c: any) => c.protocolVersionId === v.id,
          );
          const protocol = inMemoryProtocols.get(v.protocolId);
          return {
            ...v,
            contacts,
            protocol,
          };
        },
        findFirst: ({ where }: any) => {
          const list = Array.from(inMemoryVersions.values()).filter(
            (v: any) => v.status === where.status,
          );
          if (list.length === 0) return null;
          const sorted = list.sort(
            (a: any, b: any) =>
              (b.publishedAt?.getTime() || 0) - (a.publishedAt?.getTime() || 0),
          );
          const v = sorted[0];
          const contacts = Array.from(inMemoryContacts.values()).filter(
            (c: any) => c.protocolVersionId === v.id && c.isActive,
          );
          const protocol = inMemoryProtocols.get(v.protocolId);
          return {
            ...v,
            contacts,
            protocol,
          };
        },
        create: ({ data }: any) => {
          const id = `version-${Date.now()}`;
          const version = {
            id,
            protocolId: data.protocolId,
            versionNumber: data.versionNumber,
            title: data.title,
            generalGuidance: data.generalGuidance,
            immediateSteps: data.immediateSteps,
            sourceReference: data.sourceReference,
            isDemo: Boolean(data.isDemo),
            status: data.status,
            createdByUserId: data.createdByUserId,
            approvedByUserId: null,
            validFrom: null,
            validTo: null,
            publishedAt: null,
            archivedAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          inMemoryVersions.set(id, version);

          const contactsCreated: any[] = [];
          if (data.contacts?.create) {
            for (const cData of data.contacts.create) {
              const contactId = `contact-${Date.now()}-${contactsCreated.length + 1}`;
              const contact = {
                id: contactId,
                protocolVersionId: id,
                name: cData.name,
                phone: cData.phone,
                secondaryPhone: cData.secondaryPhone || null,
                channelType: cData.channelType,
                availability: cData.availability,
                address: cData.address || null,
                free: cData.free ?? true,
                source: cData.source,
                validatedAt: cData.validatedAt || null,
                validatedByUserId: cData.validatedByUserId || null,
                isDemo: Boolean(cData.isDemo),
                priorityOrder: cData.priorityOrder || 0,
                isActive: cData.isActive ?? true,
                createdAt: new Date(),
                updatedAt: new Date(),
              };
              inMemoryContacts.set(contactId, contact);
              contactsCreated.push(contact);
            }
          }

          return { ...version, contacts: contactsCreated };
        },
        update: ({ where, data }: any) => {
          const v = inMemoryVersions.get(where.id);
          if (v) {
            Object.assign(v, data);
            const contacts = Array.from(inMemoryContacts.values()).filter(
              (c: any) => c.protocolVersionId === v.id,
            );
            return { ...v, contacts };
          }
          return null;
        },
        updateMany: ({ where, data }: any) => {
          let count = 0;
          for (const v of inMemoryVersions.values()) {
            if (
              v.protocolId === where.protocolId &&
              v.status === where.status &&
              (!where.id || v.id !== where.id.not)
            ) {
              Object.assign(v, data);
              count++;
            }
          }
          return { count };
        },
      },
      emergencyContact: {
        deleteMany: ({ where }: any) => {
          let count = 0;
          for (const [id, c] of inMemoryContacts.entries()) {
            if (c.protocolVersionId === where.protocolVersionId) {
              inMemoryContacts.delete(id);
              count++;
            }
          }
          return { count };
        },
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
  // 1. Acceso Público y Consulta Inmediata (HU-CRISIS-02, HU-CRISIS-03)
  // --------------------------------------------------------------------------
  describe("Acceso Público sin Autenticación (HU-CRISIS-02, HU-CRISIS-03)", () => {
    it("1. GET /crisis/protocol/active devuelve fallback canónico cuando no hay protocolo publicado (RF-CRISIS-04/CA-03)", async () => {
      const res = await request(app.getHttpServer())
        .get("/crisis/protocol/active")
        .expect(200);

      expect(res.body.protocolCode).toBe("FALLBACK_DEMO_PROTOCOL");
      expect(res.body.contactValidation).toBe(false); // Advertencia demo
      expect(res.body.warningMessage).toContain("RF-CRISIS-04/CA-03");
      expect(res.body.disclaimer).toContain(CANONICAL_CRISIS_DISCLAIMER);
      expect(res.body.contacts.length).toBeGreaterThanOrEqual(4);

      // No inventa teléfonos: incluye MINSA Línea 113 opción 5 y UNSCH Bienestar
      const minsa = res.body.contacts.find((c: any) => c.phone === "113");
      expect(minsa).toBeDefined();
      expect(minsa.source).toContain("Ministerio de Salud");
    });

    it("2. GET /crisis/contacts devuelve directorio directo de contactos activos de auxilio", async () => {
      const res = await request(app.getHttpServer())
        .get("/crisis/contacts")
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(4);
      expect(res.body.some((c: any) => c.phone === "113")).toBe(true);
      expect(
        res.body.some((c: any) =>
          c.name.includes("Bienestar Universitario UNSCH"),
        ),
      ).toBe(true);
    });
  });

  // --------------------------------------------------------------------------
  // 2. Control de Acceso y Roles (RF-CRISIS-07 / CLINICAL_REVIEWER)
  // --------------------------------------------------------------------------
  describe("Seguridad y Roles en Gestión de Protocolos", () => {
    it("3. Deniega creación de protocolos a usuarios anónimos o estudiantes (401/403)", async () => {
      await request(app.getHttpServer())
        .post("/crisis/protocols")
        .send({ code: "CRISIS_TEST", title: "Test" })
        .expect(401);

      await request(app.getHttpServer())
        .post("/crisis/protocols")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${studentToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({ code: "CRISIS_TEST", title: "Test" })
        .expect(403);
    });

    it("4. Deniega creación de protocolos a ADMIN no clínico (solo CLINICAL_REVIEWER)", async () => {
      await request(app.getHttpServer())
        .post("/crisis/protocols")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${adminToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          code: "CRISIS_TEST_ADMIN",
          title: "Intento Admin",
          generalGuidance: "Orientación general...",
          immediateSteps: ["Paso 1"],
          sourceReference: "Referencia",
        })
        .expect(403);
    });
  });

  // --------------------------------------------------------------------------
  // 3. Flujo Editorial Completo y Versionado (DRAFT -> IN_REVIEW -> APPROVED -> PUBLISHED)
  // --------------------------------------------------------------------------
  describe("Ciclo de Vida de Versiones y Aprobación", () => {
    let createdProtocolId: string;
    let version1Id: string;

    it("5. CLINICAL_REVIEWER crea exitosamente un nuevo protocolo con versión 1 en DRAFT", async () => {
      const res = await request(app.getHttpServer())
        .post("/crisis/protocols")
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          code: "UNSCH_CRISIS_OFFICIAL",
          title: "Protocolo Institucional de Crisis UNSCH",
          description: "Protocolo formal para atención y seguridad inmediata",
          generalGuidance:
            "Tu vida y tu bienestar son lo más valioso. Por favor busca apoyo humano inmediato.",
          immediateSteps: [
            "1. Respira hondo y colócate en un entorno seguro.",
            "2. Llama gratis a la Línea 113 opción 5 del MINSA.",
            "3. Acude a la Dirección de Bienestar Universitario UNSCH.",
          ],
          sourceReference: "Resolución Rectoral UNSCH y Ley N° 30947",
          isDemo: false,
          contacts: [
            {
              name: "Línea 113 Salud — Opción 5",
              phone: "113",
              secondaryPhone: "Opción 5",
              channelType: CrisisContactChannel.NATIONAL_HOTLINE,
              availability: "24 horas, los 365 días",
              free: true,
              source: "Ministerio de Salud del Perú (MINSA)",
              validatedAt: new Date().toISOString(),
              isDemo: false,
              priorityOrder: 1,
            },
            {
              name: "Psicología — Bienestar Universitario UNSCH",
              phone: "(066) 31-2230",
              channelType: CrisisContactChannel.CAMPUS_WELLBEING,
              availability: "Lun-Vie 8am-4pm",
              free: true,
              source: "Dirección de Bienestar UNSCH 2026",
              validatedAt: new Date().toISOString(),
              isDemo: false,
              priorityOrder: 2,
            },
          ],
        })
        .expect(201);

      expect(res.body.code).toBe("UNSCH_CRISIS_OFFICIAL");
      expect(res.body.versions).toHaveLength(1);
      expect(res.body.versions[0].status).toBe(CrisisProtocolStatus.DRAFT);
      expect(res.body.versions[0].versionNumber).toBe(1);
      expect(res.body.versions[0].contacts).toHaveLength(2);

      createdProtocolId = res.body.id;
      version1Id = res.body.versions[0].id;
    });

    it("6. Rechaza publicar versión directamente desde DRAFT sin revisión (RF-CRISIS-07/CA-01)", async () => {
      const res = await request(app.getHttpServer())
        .post(`/crisis/protocols/versions/${version1Id}/publish`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(400);

      expect(res.body.error?.message || res.body.message).toContain(
        "no revisado o no aprobado",
      );
    });

    it("7. Transición secuencial: DRAFT -> IN_REVIEW -> APPROVED", async () => {
      // DRAFT -> IN_REVIEW
      const submitRes = await request(app.getHttpServer())
        .post(`/crisis/protocols/versions/${version1Id}/submit`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(200);

      expect(submitRes.body.status).toBe(CrisisProtocolStatus.IN_REVIEW);

      // IN_REVIEW -> APPROVED
      const approveRes = await request(app.getHttpServer())
        .post(`/crisis/protocols/versions/${version1Id}/approve`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(200);

      expect(approveRes.body.status).toBe(CrisisProtocolStatus.APPROVED);
      expect(approveRes.body.approvedByUserId).toBe(reviewerId);
    });

    it("8. Publica la versión aprobada y actualiza la consulta pública (APPROVED -> PUBLISHED)", async () => {
      const publishRes = await request(app.getHttpServer())
        .post(`/crisis/protocols/versions/${version1Id}/publish`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(200);

      expect(publishRes.body.status).toBe(CrisisProtocolStatus.PUBLISHED);
      expect(publishRes.body.publishedAt).toBeDefined();

      // Consulta pública ahora retorna este protocolo publicado
      const activeRes = await request(app.getHttpServer())
        .get("/crisis/protocol/active")
        .expect(200);

      expect(activeRes.body.protocolCode).toBe("UNSCH_CRISIS_OFFICIAL");
      expect(activeRes.body.versionNumber).toBe(1);
      expect(activeRes.body.contactValidation).toBe(true);
      expect(activeRes.body.contacts).toHaveLength(2);
      expect(activeRes.body.contacts[0].phone).toBe("113");
    });

    it("9. Publicación de versión 2 archiva atómicamente la versión 1 (RNF-MOD-05)", async () => {
      // Crear versión 2 en DRAFT
      const v2Res = await request(app.getHttpServer())
        .post(`/crisis/protocols/${createdProtocolId}/versions`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .send({
          title: "Protocolo Institucional de Crisis UNSCH — Actualización 2026",
          generalGuidance: "Nueva guía revisada de auxilio inmediato...",
          immediateSteps: ["1. Buscar resguardo", "2. Llamar al 113 opción 5"],
          sourceReference: "MINSA 2026",
          isDemo: false,
          contacts: [
            {
              name: "Línea 113 MINSA",
              phone: "113",
              channelType: CrisisContactChannel.NATIONAL_HOTLINE,
              availability: "24h",
              free: true,
              source: "MINSA",
              validatedAt: new Date().toISOString(),
              isDemo: false,
              priorityOrder: 1,
            },
          ],
        })
        .expect(201);

      const version2Id = v2Res.body.id;
      expect(v2Res.body.versionNumber).toBe(2);
      expect(v2Res.body.status).toBe(CrisisProtocolStatus.DRAFT);

      // DRAFT -> IN_REVIEW -> APPROVED -> PUBLISHED
      await request(app.getHttpServer())
        .post(`/crisis/protocols/versions/${version2Id}/submit`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(200);

      await request(app.getHttpServer())
        .post(`/crisis/protocols/versions/${version2Id}/approve`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(200);

      await request(app.getHttpServer())
        .post(`/crisis/protocols/versions/${version2Id}/publish`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(200);

      // Verificar que versión 1 quedó archivada y versión 2 es la activa
      const detailRes = await request(app.getHttpServer())
        .get(`/crisis/protocols/${createdProtocolId}`)
        .set("Cookie", [
          `${COOKIE_NAMES.SESSION}=${reviewerToken}`,
          `${COOKIE_NAMES.CSRF}=${validCsrfToken}`,
        ])
        .set(CSRF_HEADER_NAME, validCsrfToken)
        .expect(200);

      const v1 = detailRes.body.versions.find((v: any) => v.id === version1Id);
      const v2 = detailRes.body.versions.find((v: any) => v.id === version2Id);

      expect(v1.status).toBe(CrisisProtocolStatus.ARCHIVED);
      expect(v1.archivedAt).toBeDefined();
      expect(v2.status).toBe(CrisisProtocolStatus.PUBLISHED);

      const activeRes = await request(app.getHttpServer())
        .get("/crisis/protocol/active")
        .expect(200);

      expect(activeRes.body.versionNumber).toBe(2);
    });
  });
});
