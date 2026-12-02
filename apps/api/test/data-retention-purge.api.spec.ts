import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  resolveClock,
  purgeExpiredPreviews,
  purgeExpiredIdempotencyRecords,
  purgeExpiredAuditLogs,
  processAccountDeletionRequests,
  revokeQrPassesOnConsentRevocation,
  runFullRetentionPurge,
  PURGE_POLICIES,
} from "../../../scripts/data-retention-purge.mjs";
import { CANONICAL_DATA_TREATMENT_NOTICE } from "@campusmente/contracts";

const MONOREPO_ROOT = path.resolve(__dirname, "../../..");
const TEST_TEMP_BACKUP_DIR = path.resolve(
  __dirname,
  "temp-retention-backup-test",
);

describe("Motor de Purga y Retención Técnica de Datos (CM-OPS-003 / Spec S3)", () => {
  // In-memory mock store
  let mockStore: {
    qrPassPreviews: Map<string, any>;
    idempotencyRecords: Map<string, any>;
    auditEvents: Map<string, any>;
    deletionRequests: Map<string, any>;
    users: Map<string, any>;
    sessions: Map<string, any>;
    passwordResetTokens: Map<string, any>;
    googlePendingLinks: Map<string, any>;
    externalIdentities: Map<string, any>;
    qrPasses: Map<string, any>;
    preparationSheets: Map<string, any>;
    simulatorChecklists: Map<string, any>;
    simulatorChecklistItems: Map<string, any>;
    assessments: Map<string, any>;
    assessmentAnswers: Map<string, any>;
    assessmentResults: Map<string, any>;
    assessmentInstruments: Map<string, any>;
  };

  let mockPrisma: any;

  beforeEach(() => {
    mockStore = {
      qrPassPreviews: new Map(),
      idempotencyRecords: new Map(),
      auditEvents: new Map(),
      deletionRequests: new Map(),
      users: new Map(),
      sessions: new Map(),
      passwordResetTokens: new Map(),
      googlePendingLinks: new Map(),
      externalIdentities: new Map(),
      qrPasses: new Map(),
      preparationSheets: new Map(),
      simulatorChecklists: new Map(),
      simulatorChecklistItems: new Map(),
      assessments: new Map(),
      assessmentAnswers: new Map(),
      assessmentResults: new Map(),
      assessmentInstruments: new Map(),
    };

    mockPrisma = {
      qrPassPreview: {
        count: vi.fn(async ({ where }) => {
          let count = 0;
          for (const item of mockStore.qrPassPreviews.values()) {
            if (
              where.expiresAt?.lte &&
              new Date(item.expiresAt) <= new Date(where.expiresAt.lte)
            ) {
              count++;
            }
          }
          return count;
        }),
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, item] of Array.from(
            mockStore.qrPassPreviews.entries(),
          )) {
            if (
              where.expiresAt?.lte &&
              new Date(item.expiresAt) <= new Date(where.expiresAt.lte)
            ) {
              mockStore.qrPassPreviews.delete(id);
              count++;
            } else if (where.userId && item.userId === where.userId) {
              mockStore.qrPassPreviews.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      idempotencyRecord: {
        count: vi.fn(async ({ where }) => {
          let count = 0;
          for (const item of mockStore.idempotencyRecords.values()) {
            if (
              where.expiresAt?.lte &&
              new Date(item.expiresAt) <= new Date(where.expiresAt.lte)
            ) {
              count++;
            }
          }
          return count;
        }),
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, item] of Array.from(
            mockStore.idempotencyRecords.entries(),
          )) {
            if (
              where.expiresAt?.lte &&
              new Date(item.expiresAt) <= new Date(where.expiresAt.lte)
            ) {
              mockStore.idempotencyRecords.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      auditEvent: {
        count: vi.fn(async ({ where }) => {
          let count = 0;
          for (const item of mockStore.auditEvents.values()) {
            if (
              where.createdAt?.lte &&
              new Date(item.createdAt) <= new Date(where.createdAt.lte)
            ) {
              count++;
            }
          }
          return count;
        }),
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, item] of Array.from(
            mockStore.auditEvents.entries(),
          )) {
            if (
              where.createdAt?.lte &&
              new Date(item.createdAt) <= new Date(where.createdAt.lte)
            ) {
              mockStore.auditEvents.delete(id);
              count++;
            }
          }
          return { count };
        }),
        create: vi.fn(async ({ data }) => {
          const id = `audit-${Date.now()}-${Math.random()}`;
          const rec = { id, ...data, createdAt: new Date() };
          mockStore.auditEvents.set(id, rec);
          return rec;
        }),
      },

      deletionRequest: {
        findUnique: vi.fn(
          async ({ where }) => mockStore.deletionRequests.get(where.id) || null,
        ),
        findMany: vi.fn(async ({ where }) => {
          const list = Array.from(mockStore.deletionRequests.values());
          return list.filter((r) => {
            if (where.userId && r.userId !== where.userId) return false;
            if (where.status?.in && !where.status.in.includes(r.status))
              return false;
            if (
              where.scheduledFor?.lte &&
              new Date(r.scheduledFor) > new Date(where.scheduledFor.lte)
            )
              return false;
            return true;
          });
        }),
        update: vi.fn(async ({ where, data }) => {
          const rec = mockStore.deletionRequests.get(where.id);
          if (rec) {
            Object.assign(rec, data);
            return rec;
          }
          return null;
        }),
      },

      user: {
        update: vi.fn(async ({ where, data }) => {
          const u = mockStore.users.get(where.id);
          if (u) {
            Object.assign(u, data);
            return u;
          }
          return null;
        }),
      },

      session: {
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, s] of Array.from(mockStore.sessions.entries())) {
            if (s.userId === where.userId) {
              mockStore.sessions.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      passwordResetToken: {
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, t] of Array.from(
            mockStore.passwordResetTokens.entries(),
          )) {
            if (t.userId === where.userId) {
              mockStore.passwordResetTokens.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      googlePendingLink: {
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, l] of Array.from(
            mockStore.googlePendingLinks.entries(),
          )) {
            if (l.ownerUserId === where.ownerUserId) {
              mockStore.googlePendingLinks.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      externalIdentity: {
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, e] of Array.from(
            mockStore.externalIdentities.entries(),
          )) {
            if (e.userId === where.userId) {
              mockStore.externalIdentities.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      qrPass: {
        updateMany: vi.fn(async ({ where, data }) => {
          let count = 0;
          for (const q of mockStore.qrPasses.values()) {
            if (where.userId && q.userId !== where.userId) continue;
            if (where.status && q.status !== where.status) continue;
            Object.assign(q, data);
            count++;
          }
          return { count };
        }),
      },

      preparationSheet: {
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, sheet] of Array.from(
            mockStore.preparationSheets.entries(),
          )) {
            if (sheet.userId === where.userId) {
              mockStore.preparationSheets.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      simulatorChecklist: {
        findMany: vi.fn(async ({ where }) => {
          const list = Array.from(mockStore.simulatorChecklists.values());
          return list.filter((c) => c.userId === where.userId);
        }),
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, c] of Array.from(
            mockStore.simulatorChecklists.entries(),
          )) {
            if (c.userId === where.userId) {
              mockStore.simulatorChecklists.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      simulatorChecklistItem: {
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, itm] of Array.from(
            mockStore.simulatorChecklistItems.entries(),
          )) {
            if (
              where.checklistId?.in &&
              where.checklistId.in.includes(itm.checklistId)
            ) {
              mockStore.simulatorChecklistItems.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      assessment: {
        findMany: vi.fn(async ({ where }) => {
          const list = Array.from(mockStore.assessments.values());
          return list.filter((a) => a.userId === where.userId);
        }),
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, a] of Array.from(mockStore.assessments.entries())) {
            if (where.id?.in && where.id.in.includes(a.id)) {
              mockStore.assessments.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      assessmentAnswer: {
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, ans] of Array.from(
            mockStore.assessmentAnswers.entries(),
          )) {
            if (
              where.assessmentId?.in &&
              where.assessmentId.in.includes(ans.assessmentId)
            ) {
              mockStore.assessmentAnswers.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      assessmentResult: {
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, res] of Array.from(
            mockStore.assessmentResults.entries(),
          )) {
            if (
              where.assessmentId?.in &&
              where.assessmentId.in.includes(res.assessmentId)
            ) {
              mockStore.assessmentResults.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },

      assessmentInstrument: {
        deleteMany: vi.fn(async ({ where }) => {
          let count = 0;
          for (const [id, inst] of Array.from(
            mockStore.assessmentInstruments.entries(),
          )) {
            if (
              where.assessmentId?.in &&
              where.assessmentId.in.includes(inst.assessmentId)
            ) {
              mockStore.assessmentInstruments.delete(id);
              count++;
            }
          }
          return { count };
        }),
      },
    };

    if (fs.existsSync(TEST_TEMP_BACKUP_DIR)) {
      fs.rmSync(TEST_TEMP_BACKUP_DIR, { recursive: true, force: true });
    }
    fs.mkdirSync(TEST_TEMP_BACKUP_DIR, { recursive: true });
  });

  afterEach(() => {
    if (fs.existsSync(TEST_TEMP_BACKUP_DIR)) {
      fs.rmSync(TEST_TEMP_BACKUP_DIR, { recursive: true, force: true });
    }
  });

  describe("1. Límites Temporales de Previsualizaciones QR (TTL 10 min / Spec S3)", () => {
    it("S3/CA-01: Clock falso prueba límite de 10 min: NO borra preview vigente a los 9m 59s; SÍ borra a los 10m 01s", async () => {
      const T0 = new Date("2026-11-04T12:00:00.000Z");
      const expiresAt = new Date("2026-11-04T12:10:00.000Z"); // T0 + 10 min

      mockStore.qrPassPreviews.set("preview-1", {
        id: "preview-1",
        userId: "usr-student-1",
        expiresAt,
        projection: { phq9Level: "MILD" },
      });

      // 1.1. Evaluación en T0 + 9 min 59 seg (Aún vigente)
      const fakeClockBefore = new Date("2026-11-04T12:09:59.000Z");
      const resultBefore = await purgeExpiredPreviews(mockPrisma, {
        now: fakeClockBefore,
      });
      expect(resultBefore.purgedCount).toBe(0);
      expect(mockStore.qrPassPreviews.has("preview-1")).toBe(true);

      // 1.2. Modo dry-run en T0 + 10 min 01 seg (Detecta para purga sin mutar)
      const fakeClockAfter = new Date("2026-11-04T12:10:01.000Z");
      const resultDryRun = await purgeExpiredPreviews(mockPrisma, {
        now: fakeClockAfter,
        dryRun: true,
      });
      expect(resultDryRun.purgedCount).toBe(1);
      expect(mockStore.qrPassPreviews.has("preview-1")).toBe(true);

      // 1.3. Purga real en T0 + 10 min 01 seg (Elimina físicamente)
      const resultAfter = await purgeExpiredPreviews(mockPrisma, {
        now: fakeClockAfter,
      });
      expect(resultAfter.purgedCount).toBe(1);
      expect(mockStore.qrPassPreviews.has("preview-1")).toBe(false);
    });
  });

  describe("2. Límites Temporales de Idempotencia (TTL 24 horas / Spec S3)", () => {
    it("S3/CA-02: Clock falso prueba límite de 24 horas: NO borra registro a las 23h 59m; SÍ borra a las 24h 01m", async () => {
      const T0 = new Date("2026-11-04T00:00:00.000Z");
      const expiresAt = new Date("2026-11-05T00:00:00.000Z"); // T0 + 24 horas

      mockStore.idempotencyRecords.set("idem-1", {
        id: "idem-1",
        operation: "SUBMIT_ASSESSMENT",
        expiresAt,
      });

      // 2.1. Reloj falso en T0 + 23h 59m: Vigente, no debe eliminarse
      const fakeClockBefore = new Date("2026-11-04T23:59:00.000Z");
      const resultBefore = await purgeExpiredIdempotencyRecords(mockPrisma, {
        now: fakeClockBefore,
      });
      expect(resultBefore.purgedCount).toBe(0);
      expect(mockStore.idempotencyRecords.has("idem-1")).toBe(true);

      // 2.2. Reloj falso en T0 + 24h 01m: Expirado, debe eliminarse
      const fakeClockAfter = new Date("2026-11-05T00:01:00.000Z");
      const resultAfter = await purgeExpiredIdempotencyRecords(mockPrisma, {
        now: fakeClockAfter,
      });
      expect(resultAfter.purgedCount).toBe(1);
      expect(mockStore.idempotencyRecords.has("idem-1")).toBe(false);
    });
  });

  describe("3. Retención de Auditoría Técnica (30 días / Spec S3)", () => {
    it("S3/CA-03: Preserva logs creados hace 29 días y purga logs que superan los 30 días", async () => {
      const T0 = new Date("2026-11-04T12:00:00.000Z");

      // Log con 29 días de antigüedad (creado el 2026-10-06)
      const date29DaysAgo = new Date("2026-10-06T12:00:00.000Z");
      mockStore.auditEvents.set("audit-recent", {
        id: "audit-recent",
        action: "ROUTINE_CHECK",
        createdAt: date29DaysAgo,
      });

      // Log con 31 días de antigüedad (creado el 2026-10-04)
      const date31DaysAgo = new Date("2026-10-04T12:00:00.000Z");
      mockStore.auditEvents.set("audit-expired", {
        id: "audit-expired",
        action: "ROUTINE_CHECK",
        createdAt: date31DaysAgo,
      });

      const purgeResult = await purgeExpiredAuditLogs(mockPrisma, { now: T0 });
      expect(purgeResult.purgedCount).toBe(1);
      expect(mockStore.auditEvents.has("audit-recent")).toBe(true);
      expect(mockStore.auditEvents.has("audit-expired")).toBe(false);
    });
  });

  describe("4. Procesamiento de Solicitudes de Eliminación y Tratamiento de Datos (RF-AUTH-08, RNF-PRI-05, HU-AUTH-05)", () => {
    const studentId = "usr-student-del-01";
    const requestId = "req-del-01";

    beforeEach(() => {
      mockStore.users.set(studentId, {
        id: studentId,
        email: "estudiante.purga@unsch.edu.pe",
        status: "ACTIVE",
        passwordHash: "secure_hash_original",
      });

      mockStore.sessions.set("sess-1", { id: "sess-1", userId: studentId });
      mockStore.passwordResetTokens.set("tok-1", {
        id: "tok-1",
        userId: studentId,
      });
      mockStore.googlePendingLinks.set("glink-1", {
        id: "glink-1",
        ownerUserId: studentId,
      });
      mockStore.externalIdentities.set("ext-1", {
        id: "ext-1",
        userId: studentId,
      });

      mockStore.qrPasses.set("qr-1", {
        id: "qr-1",
        userId: studentId,
        status: "ACTIVE",
        ciphertext: "super_secret_encrypted_data",
        nonce: "nonce12bytes",
        tag: "tag16bytes",
      });

      mockStore.preparationSheets.set("sheet-1", {
        id: "sheet-1",
        userId: studentId,
        concerns: "Siento mucha ansiedad académica",
      });

      mockStore.simulatorChecklists.set("cl-1", {
        id: "cl-1",
        userId: studentId,
        title: "Checklist privada",
      });
      mockStore.simulatorChecklistItems.set("cli-1", {
        id: "cli-1",
        checklistId: "cl-1",
        text: "Preguntar sobre horarios",
      });

      mockStore.assessments.set("asm-1", {
        id: "asm-1",
        userId: studentId,
      });
      mockStore.assessmentAnswers.set("ans-1", {
        id: "ans-1",
        assessmentId: "asm-1",
        itemCode: "PHQ9_01",
      });
    });

    it("S3/CA-04: Clock falso no procesa solicitud programada para el futuro (scheduledFor > now)", async () => {
      const scheduledFor = new Date("2026-11-20T00:00:00.000Z");
      mockStore.deletionRequests.set(requestId, {
        id: requestId,
        userId: studentId,
        status: "SCHEDULED",
        scheduledFor,
      });

      // Reloj falso a mitad del ciclo (2026-11-10)
      const fakeClockMid = new Date("2026-11-10T00:00:00.000Z");
      const result = await processAccountDeletionRequests(mockPrisma, {
        now: fakeClockMid,
      });

      expect(result.processedCount).toBe(0);
      expect(mockStore.deletionRequests.get(requestId).status).toBe(
        "SCHEDULED",
      );
      expect(mockStore.sessions.size).toBe(1);
      expect(mockStore.preparationSheets.size).toBe(1);
    });

    it("S3/CA-05: Al alcanzar scheduledFor, purga fichas, checklists, respuestas, credenciales y copia cifrada QR respetando FK", async () => {
      const scheduledFor = new Date("2026-11-20T00:00:00.000Z");
      mockStore.deletionRequests.set(requestId, {
        id: requestId,
        userId: studentId,
        status: "SCHEDULED",
        scheduledFor,
      });

      // Reloj falso justo después del vencimiento
      const fakeClockDue = new Date("2026-11-20T00:01:00.000Z");
      const result = await processAccountDeletionRequests(mockPrisma, {
        now: fakeClockDue,
      });

      expect(result.processedCount).toBe(1);
      const resItem = result.results[0];
      expect(resItem.status).toBe("COMPLETED");

      // 1. Sesiones y credenciales eliminadas
      expect(mockStore.sessions.has("sess-1")).toBe(false);
      expect(mockStore.passwordResetTokens.has("tok-1")).toBe(false);
      expect(mockStore.googlePendingLinks.has("glink-1")).toBe(false);
      expect(mockStore.externalIdentities.has("ext-1")).toBe(false);

      // 2. Ficha privada y checklists eliminados
      expect(mockStore.preparationSheets.has("sheet-1")).toBe(false);
      expect(mockStore.simulatorChecklists.has("cl-1")).toBe(false);
      expect(mockStore.simulatorChecklistItems.has("cli-1")).toBe(false);

      // 3. Evaluaciones y respuestas eliminadas
      expect(mockStore.assessments.has("asm-1")).toBe(false);
      expect(mockStore.assessmentAnswers.has("ans-1")).toBe(false);

      // 4. Copia cifrada de QR neutralizada y revocada (derecho al olvido)
      const qrPass = mockStore.qrPasses.get("qr-1");
      expect(qrPass.status).toBe("REVOKED");
      expect(qrPass.ciphertext).toBe("[PURGED_RIGHT_TO_BE_FORGOTTEN]");
      expect(qrPass.nonce).toBe("");
      expect(qrPass.tag).toBe("");

      // 5. Usuario desactivado con credenciales sobrescritas (RF-AUTH-08/CA-02)
      const user = mockStore.users.get(studentId);
      expect(user.status).toBe("DEACTIVATED");
      expect(user.passwordHash).toBe("[PURGED_RIGHT_TO_BE_FORGOTTEN]");
      expect(user.passwordAuthEnabled).toBe(false);

      // 6. Solicitud marcada como COMPLETED con completedAt
      const req = mockStore.deletionRequests.get(requestId);
      expect(req.status).toBe("COMPLETED");
      expect(req.completedAt).toEqual(fakeClockDue);

      // 7. Evento de auditoría emitido
      const auditPurged = Array.from(mockStore.auditEvents.values()).find(
        (a) => a.action === "ACCOUNT_DELETION_PURGED",
      );
      expect(auditPurged).toBeDefined();
      expect(auditPurged.entityId).toBe(studentId);
    });
  });

  describe("5. Cascada de Revocación de Consentimiento QR (HU-AUTH-05/CA-01)", () => {
    it("HU-AUTH-05/CA-01: Revocar consentimiento QR revoca pases activos y neutraliza el ciphertext", async () => {
      const studentId = "usr-student-qr-cascade";
      mockStore.qrPasses.set("qr-active-1", {
        id: "qr-active-1",
        userId: studentId,
        status: "ACTIVE",
        ciphertext: "secret_qr_payload",
      });
      mockStore.qrPasses.set("qr-already-revoked", {
        id: "qr-already-revoked",
        userId: studentId,
        status: "REVOKED",
        ciphertext: "already_revoked",
      });

      const T0 = new Date("2026-11-04T15:00:00.000Z");
      const cascadeResult = await revokeQrPassesOnConsentRevocation(
        mockPrisma,
        studentId,
        { now: T0 },
      );

      expect(cascadeResult.affectedCount).toBe(1);
      const pass = mockStore.qrPasses.get("qr-active-1");
      expect(pass.status).toBe("REVOKED");
      expect(pass.ciphertext).toBe("[PURGED_CONSENT_REVOKED]");

      // Auditoría emitida
      const audit = Array.from(mockStore.auditEvents.values()).find(
        (a) => a.action === "QR_PASS_REVOKED",
      );
      expect(audit).toBeDefined();
      expect(audit.actorId).toBe(studentId);
    });
  });

  describe("6. Ejecución Consolidada y Políticas (Spec S3 / RF-AUTH-08/CA-03)", () => {
    it("S3/CA-06: runFullRetentionPurge orquesta todas las purgas y soporta rotación de respaldos a 7 días", async () => {
      // Crear un backup viejo (> 7 días) y uno reciente en el directorio temporal
      const oldBackupName = "backup-2026-10-20T10-00-00.json";
      const newBackupName = "backup-2026-11-03T10-00-00.json";
      fs.writeFileSync(
        path.join(TEST_TEMP_BACKUP_DIR, oldBackupName),
        JSON.stringify({ tables: {} }),
      );
      fs.writeFileSync(
        path.join(TEST_TEMP_BACKUP_DIR, newBackupName),
        JSON.stringify({ tables: {} }),
      );

      const T0 = new Date("2026-11-04T12:00:00.000Z");

      const fullResult = await runFullRetentionPurge(mockPrisma, {
        now: T0,
        backupDir: TEST_TEMP_BACKUP_DIR,
      });

      expect(fullResult.timestamp).toBe(T0.toISOString());
      expect(fullResult.previews).toBeDefined();
      expect(fullResult.idempotency).toBeDefined();
      expect(fullResult.auditLogs).toBeDefined();
      expect(fullResult.deletions).toBeDefined();
      expect(fullResult.backups.prunedFiles).toContain(oldBackupName);
      expect(fullResult.backups.keptFiles).toContain(newBackupName);
    });

    it("RF-AUTH-08/CA-03: Aviso Canónico informa explícitamente qué datos se conservan, anonimizan y eliminan", () => {
      expect(CANONICAL_DATA_TREATMENT_NOTICE).toBeDefined();
      expect(
        CANONICAL_DATA_TREATMENT_NOTICE.retainedData.length,
      ).toBeGreaterThan(0);
      expect(
        CANONICAL_DATA_TREATMENT_NOTICE.anonymizedData.length,
      ).toBeGreaterThan(0);
      expect(CANONICAL_DATA_TREATMENT_NOTICE.purgedData.length).toBeGreaterThan(
        0,
      );

      // Verificar que se conserve auditoría legal
      expect(
        CANONICAL_DATA_TREATMENT_NOTICE.retainedData.some((d) =>
          d.includes("auditoría"),
        ),
      ).toBe(true);
      // Verificar que se purguen sesiones y QR
      expect(
        CANONICAL_DATA_TREATMENT_NOTICE.purgedData.some((d) =>
          d.includes("Sesiones"),
        ),
      ).toBe(true);
      expect(
        CANONICAL_DATA_TREATMENT_NOTICE.purgedData.some((d) =>
          d.includes("QR"),
        ),
      ).toBe(true);
    });

    it("Spec S3: Política operacional formal documentada y registrada en el repositorio", () => {
      const policyPath = path.resolve(
        MONOREPO_ROOT,
        "docs/operacion/politica-purga-retencion-datos.md",
      );
      expect(fs.existsSync(policyPath)).toBe(true);
      const content = fs.readFileSync(policyPath, "utf-8");
      expect(content).toContain("POL-OPS-003-PUR");
      expect(content).toContain("10 minutos");
      expect(content).toContain("24 horas");
      expect(content).toContain("30 días");
      expect(content).toContain("7 días");
      expect(content).toMatch(/pendiente.*homologaci[oó]n/i);
    });
  });
});
