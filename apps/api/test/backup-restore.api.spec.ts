import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  createBackupPayload,
  verifyBackupContent,
  restoreBackup,
  pruneExpiredBackups,
  sanitizeConnectionUrl,
  writeBackupToFile,
  resolveAes256Key,
  DEPENDENCY_RESTORATION_ORDER,
  BACKUP_VERSION,
} from "../../../scripts/db-backup-restore.mjs";

const MONOREPO_ROOT = path.resolve(__dirname, "../../..");
const TEST_TEMP_BACKUP_DIR = path.resolve(__dirname, "temp-backups-test");

describe("Motor de Copias de Seguridad, Restauración y Retención (CM-OPS-002 / Spec S2)", () => {
  const testKey32 = crypto.randomBytes(32);

  // Fixture sintético representativo de la base de datos de CampusMente
  const mockDatabaseSeed = {
    systemSettings: [
      { key: "APP_NAME", value: "CampusMente", isClinical: false },
      { key: "QR_TTL_MINUTES", value: "10080", isClinical: false },
    ],
    users: [
      {
        id: "usr-student-001",
        email: "student.test@unsch.edu.pe",
        role: "STUDENT",
      },
      {
        id: "usr-psych-001",
        email: "psych.test@unsch.edu.pe",
        role: "PSYCHOLOGIST",
      },
      { id: "usr-admin-001", email: "admin.test@unsch.edu.pe", role: "ADMIN" },
    ],
    consents: [
      {
        id: "cns-001",
        userId: "usr-student-001",
        type: "GENERAL",
        version: "1.0.0",
        status: "ACCEPTED",
      },
    ],
    contentResources: [
      { id: "res-001", slug: "guia-manejo-estres", category: "MANEJO_ESTRES" },
    ],
    contentVersions: [
      {
        id: "ver-001",
        resourceId: "res-001",
        versionNumber: 1,
        title: "Guía de Respiración",
      },
    ],
    contentChunks: [
      {
        id: "chk-001",
        versionId: "ver-001",
        chunkIndex: 0,
        text: "Inhala profundamente en 4 tiempos...",
      },
    ],
    assessments: [
      { id: "asm-001", userId: "usr-student-001", status: "SUBMITTED" },
    ],
    assessmentAnswers: [
      { id: "ans-001", assessmentId: "asm-001", itemCode: "PHQ9_01", value: 1 },
    ],
    qrPasses: [
      {
        id: "qr-001",
        assessmentId: "asm-001",
        tokenHash: "a".repeat(64),
        status: "ACTIVE",
      },
    ],
    auditLogs: [
      { id: "aud-001", action: "USER_LOGIN", actorId: "usr-student-001" },
    ],
    incidents: [],
  };

  beforeEach(() => {
    if (!fs.existsSync(TEST_TEMP_BACKUP_DIR)) {
      fs.mkdirSync(TEST_TEMP_BACKUP_DIR, { recursive: true });
    }
  });

  afterEach(() => {
    if (fs.existsSync(TEST_TEMP_BACKUP_DIR)) {
      fs.rmSync(TEST_TEMP_BACKUP_DIR, { recursive: true, force: true });
    }
  });

  // ----------------------------------------------------------------------------------------
  // 1. Generación de Respaldo y Cifrado Simétrico AES-256-GCM (RNF-DISP-05)
  // ----------------------------------------------------------------------------------------
  describe("1. Generación de Respaldo y Cifrado Autenticado (RNF-DISP-05)", () => {
    it("RNF-DISP-05/CA-01: Genera copia plana con metadatos de versión y hash SHA-256 verificable", () => {
      const backup = createBackupPayload(mockDatabaseSeed, {
        encrypt: false,
        environment: "test",
      });

      expect(backup.isEncrypted).toBe(false);
      expect(backup.sha256).toBeDefined();
      expect(backup.sha256.length).toBe(64); // SHA-256 hex
      expect(backup.metadata.version).toBe(BACKUP_VERSION);
      expect(backup.metadata.recordCounts.users).toBe(3);
      expect(backup.metadata.recordCounts.consents).toBe(1);
      expect(backup.metadata.recordCounts.assessments).toBe(1);
    });

    it("RNF-DISP-05/CA-02: Cifra el contenido con AES-256-GCM produciendo contenedor autenticado", () => {
      const backup = createBackupPayload(mockDatabaseSeed, {
        encrypt: true,
        encryptionKey: testKey32,
        environment: "test",
      });

      expect(backup.isEncrypted).toBe(true);
      const container = JSON.parse(backup.serialized);
      expect(container.format).toBe("CAMPUSMENTE_ENCRYPTED_BACKUP_V1");
      expect(container.algorithm).toBe("aes-256-gcm");
      expect(container.nonce).toBeDefined();
      expect(container.tag).toBeDefined();
      expect(container.ciphertext).toBeDefined();
      expect(container.contentSha256).toBe(backup.sha256);
    });

    it("RNF-DISP-05/CA-03: Sanitiza credenciales de conexión en los metadatos del respaldo (RNF-SEC-10)", () => {
      const rawUrl =
        "postgresql://campus_admin:SuperSecretPass123!@db.internal:5432/campusmente?schema=public";
      const sanitized = sanitizeConnectionUrl(rawUrl);
      expect(sanitized).not.toContain("SuperSecretPass123!");
      expect(sanitized).toContain("[REDACTED]");
      expect(sanitized).toContain("campus_admin");
      expect(sanitized).toContain("db.internal:5432");

      const backup = createBackupPayload(mockDatabaseSeed, {
        databaseUrl: rawUrl,
      });
      expect(backup.metadata.database).toBe(sanitized);
    });
  });

  // ----------------------------------------------------------------------------------------
  // 2. Verificación de Integridad y Detección de Manipulación (RNF-DISP-06 / Spec S2)
  // ----------------------------------------------------------------------------------------
  describe("2. Verificación de Integridad y Detección de Manipulación (RNF-DISP-06)", () => {
    it("RNF-DISP-06/CA-01: Descifra y verifica exitosamente un respaldo íntegro con clave válida", () => {
      const backup = createBackupPayload(mockDatabaseSeed, {
        encrypt: true,
        encryptionKey: testKey32,
      });

      const verification = verifyBackupContent(backup.serialized, {
        encryptionKey: testKey32,
      });

      expect(verification.valid).toBe(true);
      expect(verification.errors.length).toBe(0);
      expect(verification.payload.tables.users.length).toBe(3);
    });

    it("RNF-DISP-06/CA-02: Rechaza descifrado si se utiliza una clave simétrica incorrecta", () => {
      const backup = createBackupPayload(mockDatabaseSeed, {
        encrypt: true,
        encryptionKey: testKey32,
      });

      const wrongKey = crypto.randomBytes(32);
      const verification = verifyBackupContent(backup.serialized, {
        encryptionKey: wrongKey,
      });

      expect(verification.valid).toBe(false);
      expect(verification.errors[0]).toMatch(/DECRYPTION_FAILED/i);
    });

    it("RNF-DISP-06/CA-03: Detecta manipulación en el texto cifrado gracias al Auth Tag de AES-256-GCM", () => {
      const backup = createBackupPayload(mockDatabaseSeed, {
        encrypt: true,
        encryptionKey: testKey32,
      });

      const container = JSON.parse(backup.serialized);
      // Alterar un carácter del ciphertext (manipulación de datos)
      const rawBuf = Buffer.from(container.ciphertext, "base64");
      rawBuf[0] ^= 0xff; // Invertir bits
      container.ciphertext = rawBuf.toString("base64");

      const verification = verifyBackupContent(JSON.stringify(container), {
        encryptionKey: testKey32,
      });

      expect(verification.valid).toBe(false);
      expect(verification.errors[0]).toMatch(/DECRYPTION_FAILED|manipulación/i);
    });
  });

  // ----------------------------------------------------------------------------------------
  // 3. Restauración con Validación de Claves Foráneas y Muestras (Spec S2 / RNF-DISP-06)
  // ----------------------------------------------------------------------------------------
  describe("3. Restauración, Orden Topológico y Comprobación de Muestras (Spec S2)", () => {
    it("Spec S2 / CA-01: Restaura respetando el orden topológico de claves foráneas (FK)", () => {
      const backup = createBackupPayload(mockDatabaseSeed);
      const restoreResult = restoreBackup(backup.serialized);

      expect(restoreResult.success).toBe(true);
      expect(restoreResult.sampleCheckPassed).toBe(true);

      // Verificar orden topológico: users antes de consents y assessments
      const usersIdx = restoreResult.orderedTables.indexOf("users");
      const consentsIdx = restoreResult.orderedTables.indexOf("consents");
      const assessmentsIdx = restoreResult.orderedTables.indexOf("assessments");
      const answersIdx =
        restoreResult.orderedTables.indexOf("assessmentAnswers");
      const qrPassesIdx = restoreResult.orderedTables.indexOf("qrPasses");

      expect(usersIdx).toBeLessThan(consentsIdx);
      expect(usersIdx).toBeLessThan(assessmentsIdx);
      expect(assessmentsIdx).toBeLessThan(answersIdx);
      expect(assessmentsIdx).toBeLessThan(qrPassesIdx);
    });

    it("Spec S2 / CA-02: Aborta la restauración si se detectan violaciones de FK (registros huérfanos)", () => {
      // Corromper intencionalmente una relación foránea: consent referencing non-existent user
      const corruptedSeed = JSON.parse(JSON.stringify(mockDatabaseSeed));
      corruptedSeed.consents.push({
        id: "cns-orphan",
        userId: "usr-ghost-does-not-exist",
        type: "GENERAL",
        version: "1.0.0",
        status: "ACCEPTED",
      });

      const backup = createBackupPayload(corruptedSeed);

      expect(() => restoreBackup(backup.serialized)).toThrow(
        /RESTORE_ABORTED[\s\S]*FK_VIOLATION/i,
      );
    });

    it("Spec S2 / CA-03: Realiza sample check validando roles conformes y usuarios esperados", () => {
      const backup = createBackupPayload(mockDatabaseSeed);
      const result = restoreBackup(backup.serialized);

      expect(result.sampleChecks.usersPresent).toBe(true);
      expect(result.sampleChecks.consentsPresent).toBe(true);
      expect(result.sampleChecks.assessmentsPresent).toBe(true);
      expect(result.sampleChecks.rolesConformant).toBe(true);
    });
  });

  // ----------------------------------------------------------------------------------------
  // 4. Política de Retención y Rotación a 7 Días (RNF-PRI-05/CA-03)
  // ----------------------------------------------------------------------------------------
  describe("4. Rotación y Purga por Política de Retención de 7 Días (RNF-PRI-05/CA-03)", () => {
    it("RNF-PRI-05/CA-03: Purga copias con más de 7 días y preserva las copias vigentes (<= 7 días)", () => {
      const now = new Date("2026-11-04T12:00:00Z");

      // Archivo 1: Reciente (creado hace 2 días) -> DEBE PRESERVARSE
      const recentDate = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
      const recentBackup = createBackupPayload(mockDatabaseSeed, {
        timestamp: recentDate,
      });
      writeBackupToFile(recentBackup, { backupDir: TEST_TEMP_BACKUP_DIR });

      // Archivo 2: Límite vigente (creado hace 6 días) -> DEBE PRESERVARSE
      const sixDaysOldDate = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
      const sixDaysBackup = createBackupPayload(mockDatabaseSeed, {
        timestamp: sixDaysOldDate,
      });
      writeBackupToFile(sixDaysBackup, { backupDir: TEST_TEMP_BACKUP_DIR });

      // Archivo 3: Expirado (creado hace 8 días) -> DEBE ELIMINARSE
      const eightDaysOldDate = new Date(
        now.getTime() - 8 * 24 * 60 * 60 * 1000,
      );
      const eightDaysBackup = createBackupPayload(mockDatabaseSeed, {
        timestamp: eightDaysOldDate,
      });
      writeBackupToFile(eightDaysBackup, { backupDir: TEST_TEMP_BACKUP_DIR });

      // Archivo 4: Muy antiguo (creado hace 30 días) -> DEBE ELIMINARSE
      const oldDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const oldBackup = createBackupPayload(mockDatabaseSeed, {
        timestamp: oldDate,
      });
      writeBackupToFile(oldBackup, { backupDir: TEST_TEMP_BACKUP_DIR });

      const pruneResult = pruneExpiredBackups({
        backupDir: TEST_TEMP_BACKUP_DIR,
        retentionDays: 7,
        simulatedNow: now,
      });

      expect(pruneResult.prunedFiles.length).toBe(2);
      expect(pruneResult.keptFiles.length).toBe(2);
      expect(pruneResult.freedBytes).toBeGreaterThan(0);

      const remainingFiles = fs.readdirSync(TEST_TEMP_BACKUP_DIR);
      expect(remainingFiles.length).toBe(2);
    });
  });

  // ----------------------------------------------------------------------------------------
  // 5. Exclusión en Control de Versiones y Documentación de Política
  // ----------------------------------------------------------------------------------------
  describe("5. Exclusiones en .gitignore y Documentación de Política", () => {
    it(".gitignore debe excluir explícitamente el directorio backups/ y extensiones *.dump, *.backup, *.enc", () => {
      const gitignorePath = path.join(MONOREPO_ROOT, ".gitignore");
      const gitignore = fs.readFileSync(gitignorePath, "utf-8");

      expect(gitignore).toContain("backups/");
      expect(gitignore).toContain("*.dump");
      expect(gitignore).toContain("*.backup");
      expect(gitignore).toContain("*.enc");
    });

    it("docs/operacion/politica-respaldos-y-restauracion.md debe existir y documentar la política", () => {
      const policyPath = path.join(
        MONOREPO_ROOT,
        "docs/operacion/politica-respaldos-y-restauracion.md",
      );
      expect(fs.existsSync(policyPath)).toBe(true);

      const content = fs.readFileSync(policyPath, "utf-8");
      expect(content).toContain("RNF-DISP-05");
      expect(content).toContain("RNF-DISP-06");
      expect(content).toContain("RNF-PRI-05");
      expect(content).toContain("AES-256-GCM");
      expect(content).toContain("7 días");
    });
  });
});
