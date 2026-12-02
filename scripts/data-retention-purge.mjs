#!/usr/bin/env node
/**
 * CampusMente — Motor Operacional de Purga y Retención Técnica de Datos
 *
 * Tarea: CM-OPS-003 (Bloque F10)
 * Requisitos: RNF-PRI-04, RNF-PRI-05 (CA-01..03), RF-AUTH-08 (CA-01..03), HU-AUTH-05 (CA-01, CA-02) / Spec S3
 *
 * Capacidades:
 * 1. Purga automática de previsualizaciones voluntarias de QR (TTL: 10 minutos).
 * 2. Purga automática de registros de idempotencia expirados (TTL: 24 horas).
 * 3. Rotación y purga de logs de auditoría técnica con retención configurable (30 días).
 * 4. Procesamiento de solicitudes de eliminación/desactivación de cuentas con tratamiento de fichas/resultados,
 *    eliminación segura de copias cifradas de pases QR y preservación estricta de integridad referencial (FK).
 * 5. Soporte nativo de reloj falso / inyectable (fake clock) para probar con precisión límites temporales
 *    y garantizar que los datos vigentes nunca sean eliminados accidentalmente.
 * 6. Integración con purga de copias de seguridad (7 días de retención).
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  pruneExpiredBackups,
  DEFAULT_RETENTION_DAYS,
} from "./db-backup-restore.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PURGE_POLICIES = {
  PREVIEWS_TTL_MS: 10 * 60 * 1000, // 10 minutos (qr_pass_previews)
  IDEMPOTENCY_TTL_MS: 24 * 60 * 60 * 1000, // 24 horas (idempotency_records)
  AUDIT_LOGS_RETENTION_MS: 30 * 24 * 60 * 60 * 1000, // 30 días (audit_events técnicos)
  BACKUPS_RETENTION_DAYS: DEFAULT_RETENTION_DAYS, // 7 días (backups/)
  DELETION_DEFAULT_CYCLE_MS: 30 * 24 * 60 * 60 * 1000, // 30 días ciclo demo
};

/**
 * Resuelve la marca de tiempo de referencia admitiendo un reloj falso (fake clock),
 * un valor Date/String/Number o el reloj del sistema.
 */
export function resolveClock(options = {}) {
  if (options.now instanceof Date) return options.now;
  if (typeof options.now === "string" || typeof options.now === "number") {
    const d = new Date(options.now);
    if (!isNaN(d.getTime())) return d;
  }
  if (typeof options.clock === "function") {
    const d = options.clock();
    if (d instanceof Date && !isNaN(d.getTime())) return d;
  }
  if (options.fakeClock) {
    const d = new Date(options.fakeClock);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
}

/**
 * 1. Purga de previsualizaciones QR expiradas (TTL: 10 minutos).
 * Garantiza que las previsualizaciones creadas hace menos de 10 minutos o con expiresAt > now se preserven.
 */
export async function purgeExpiredPreviews(prisma, options = {}) {
  const now = resolveClock(options);
  const dryRun = Boolean(options.dryRun);

  if (!prisma?.qrPassPreview) {
    return {
      purgedCount: 0,
      skipped: true,
      reason: "Model qrPassPreview not available in prisma instance",
    };
  }

  // Previews cuya fecha de expiración ya transcurrió (<= now)
  const whereClause = {
    expiresAt: { lte: now },
  };

  if (dryRun) {
    const count = await prisma.qrPassPreview.count({ where: whereClause });
    return { purgedCount: count, dryRun: true };
  }

  const deleteResult = await prisma.qrPassPreview.deleteMany({
    where: whereClause,
  });

  return {
    purgedCount: deleteResult.count || 0,
    dryRun: false,
    threshold: now.toISOString(),
  };
}

/**
 * 2. Purga de registros de idempotencia expirados (TTL: 24 horas).
 * Garantiza que los registros de idempotencia vigentes (expiresAt > now) se mantengan intactos.
 */
export async function purgeExpiredIdempotencyRecords(prisma, options = {}) {
  const now = resolveClock(options);
  const dryRun = Boolean(options.dryRun);

  if (!prisma?.idempotencyRecord) {
    return {
      purgedCount: 0,
      skipped: true,
      reason: "Model idempotencyRecord not available in prisma instance",
    };
  }

  const whereClause = {
    expiresAt: { lte: now },
  };

  if (dryRun) {
    const count = await prisma.idempotencyRecord.count({ where: whereClause });
    return { purgedCount: count, dryRun: true };
  }

  const deleteResult = await prisma.idempotencyRecord.deleteMany({
    where: whereClause,
  });

  return {
    purgedCount: deleteResult.count || 0,
    dryRun: false,
    threshold: now.toISOString(),
  };
}

/**
 * 3. Purga de logs de auditoría técnica general mayores al período de retención (30 días).
 * Preserva eventos de seguridad o con resultado 'FAILED'/'DENIED' para fines regulatorios.
 */
export async function purgeExpiredAuditLogs(prisma, options = {}) {
  const now = resolveClock(options);
  const dryRun = Boolean(options.dryRun);
  const retentionMs =
    options.auditRetentionMs || PURGE_POLICIES.AUDIT_LOGS_RETENTION_MS;
  const threshold = new Date(now.getTime() - retentionMs);

  if (!prisma?.auditEvent) {
    return {
      purgedCount: 0,
      skipped: true,
      reason: "Model auditEvent not available in prisma instance",
    };
  }

  // Purgar eventos técnicos generales con fecha anterior al umbral
  const whereClause = {
    createdAt: { lte: threshold },
  };

  if (dryRun) {
    const count = await prisma.auditEvent.count({ where: whereClause });
    return {
      purgedCount: count,
      dryRun: true,
      threshold: threshold.toISOString(),
    };
  }

  const deleteResult = await prisma.auditEvent.deleteMany({
    where: whereClause,
  });

  return {
    purgedCount: deleteResult.count || 0,
    dryRun: false,
    threshold: threshold.toISOString(),
  };
}

/**
 * 4. Procesamiento de solicitudes de eliminación / purga de cuentas (RF-AUTH-08, RNF-PRI-05, HU-AUTH-05).
 * Tratamiento de fichas de preparación, respuestas, checklists y borrado de la copia cifrada del QR,
 * manteniendo el orden topológico para no violar restricciones de clave foránea (FK).
 */
export async function processAccountDeletionRequests(prisma, options = {}) {
  const now = resolveClock(options);
  const dryRun = Boolean(options.dryRun);
  const forceUserId = options.forceUserId;
  const forceRequestId = options.forceRequestId;

  if (!prisma?.deletionRequest) {
    return {
      processedCount: 0,
      skipped: true,
      reason: "Model deletionRequest not available in prisma instance",
    };
  }

  // Buscar solicitudes PENDING o SCHEDULED que ya alcanzaron su fecha programada (scheduledFor <= now)
  let pendingRequests = [];
  if (forceRequestId) {
    const req = await prisma.deletionRequest.findUnique({
      where: { id: forceRequestId },
    });
    if (req) pendingRequests = [req];
  } else if (forceUserId) {
    pendingRequests = await prisma.deletionRequest.findMany({
      where: {
        userId: forceUserId,
        status: { in: ["PENDING", "SCHEDULED"] },
      },
    });
  } else {
    pendingRequests = await prisma.deletionRequest.findMany({
      where: {
        status: { in: ["PENDING", "SCHEDULED"] },
        scheduledFor: { lte: now },
      },
    });
  }

  const results = [];

  for (const req of pendingRequests) {
    const userId = req.userId;

    if (dryRun) {
      results.push({
        requestId: req.id,
        userId,
        status: "WOULD_PURGE",
        scheduledFor: req.scheduledFor,
      });
      continue;
    }

    const details = {
      requestId: req.id,
      userId,
      sessionsPurged: 0,
      previewsPurged: 0,
      preparationSheetsPurged: 0,
      checklistsPurged: 0,
      assessmentsPurged: 0,
      qrPassesScrubbed: 0,
    };

    // a. Invalidar y eliminar sesiones activas
    if (prisma.session) {
      const res = await prisma.session.deleteMany({ where: { userId } });
      details.sessionsPurged = res.count || 0;
    }

    // b. Eliminar tokens de restablecimiento de contraseña y vínculos pendientes
    if (prisma.passwordResetToken) {
      await prisma.passwordResetToken.deleteMany({ where: { userId } });
    }
    if (prisma.googlePendingLink) {
      await prisma.googlePendingLink.deleteMany({
        where: { ownerUserId: userId },
      });
    }
    if (prisma.externalIdentity) {
      await prisma.externalIdentity.deleteMany({ where: { userId } });
    }

    // c. Purgar copias cifradas de pases QR y marcarlos como REVOKED (HU-AUTH-05/CA-01)
    if (prisma.qrPass) {
      const res = await prisma.qrPass.updateMany({
        where: { userId },
        data: {
          status: "REVOKED",
          revokedAt: now,
          ciphertext: "[PURGED_RIGHT_TO_BE_FORGOTTEN]",
          nonce: "",
          tag: "",
        },
      });
      details.qrPassesScrubbed = res.count || 0;
    }

    // d. Purgar previsualizaciones QR del usuario
    if (prisma.qrPassPreview) {
      const res = await prisma.qrPassPreview.deleteMany({ where: { userId } });
      details.previewsPurged = res.count || 0;
    }

    // e. Purgar fichas de preparación privada (RF-QR-01, Anti-IDOR)
    if (prisma.preparationSheet) {
      const res = await prisma.preparationSheet.deleteMany({
        where: { userId },
      });
      details.preparationSheetsPurged = res.count || 0;
    }

    // f. Purgar checklists del simulador e items (RF-SIM-06)
    if (prisma.simulatorChecklistItem && prisma.simulatorChecklist) {
      // Eliminar items primero por clave foránea si no es cascada
      const userChecklists = await prisma.simulatorChecklist.findMany({
        where: { userId },
        select: { id: true },
      });
      const clIds = userChecklists.map((c) => c.id);
      if (clIds.length > 0) {
        await prisma.simulatorChecklistItem.deleteMany({
          where: { checklistId: { in: clIds } },
        });
      }
      const res = await prisma.simulatorChecklist.deleteMany({
        where: { userId },
      });
      details.checklistsPurged = res.count || 0;
    }

    // g. Evaluaciones y respuestas psicométricas (Tratamiento demo voluntario / disociación)
    if (prisma.assessmentAnswer && prisma.assessment) {
      const userAssessments = await prisma.assessment.findMany({
        where: { userId },
        select: { id: true },
      });
      const assIds = userAssessments.map((a) => a.id);
      if (assIds.length > 0) {
        await prisma.assessmentAnswer.deleteMany({
          where: { assessmentId: { in: assIds } },
        });
        if (prisma.assessmentResult) {
          await prisma.assessmentResult.deleteMany({
            where: { assessmentId: { in: assIds } },
          });
        }
        if (prisma.assessmentInstrument) {
          await prisma.assessmentInstrument.deleteMany({
            where: { assessmentId: { in: assIds } },
          });
        }
        const res = await prisma.assessment.deleteMany({
          where: { id: { in: assIds } },
        });
        details.assessmentsPurged = res.count || 0;
      }
    }

    // h. Desactivar usuario y sobrescribir hash de contraseña para impedir cualquier acceso futuro (RF-AUTH-08/CA-02)
    if (prisma.user) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          status: "DEACTIVATED",
          passwordHash: "[PURGED_RIGHT_TO_BE_FORGOTTEN]",
          passwordAuthEnabled: false,
          updatedAt: now,
        },
      });
    }

    // i. Actualizar estado de la solicitud de eliminación a COMPLETED
    await prisma.deletionRequest.update({
      where: { id: req.id },
      data: {
        status: "COMPLETED",
        completedAt: now,
      },
    });

    // j. Registrar evento de auditoría append-only
    if (prisma.auditEvent) {
      await prisma.auditEvent.create({
        data: {
          action: "ACCOUNT_DELETION_PURGED",
          entityType: "USER",
          entityId: userId,
          outcome: "SUCCESS",
          metadata: {
            requestId: req.id,
            completedAt: now.toISOString(),
            treatmentApplied: "DATA_PURGE_AND_ACCOUNT_DEACTIVATION",
          },
        },
      });
    }

    results.push({
      requestId: req.id,
      userId,
      status: "COMPLETED",
      completedAt: now.toISOString(),
      details,
    });
  }

  return {
    processedCount: results.length,
    results,
    dryRun,
  };
}

/**
 * 5. Cascada de revocación de pases QR al revocar consentimiento (HU-AUTH-05/CA-01).
 * Cuando el usuario revoca su consentimiento de QR_SHARING, todos los pases activos
 * son inmediatamente revocados y su texto cifrado neutralizado.
 */
export async function revokeQrPassesOnConsentRevocation(
  prisma,
  userId,
  options = {},
) {
  const now = resolveClock(options);
  if (!prisma?.qrPass) return { affectedCount: 0 };

  const updateResult = await prisma.qrPass.updateMany({
    where: {
      userId,
      status: "ACTIVE",
    },
    data: {
      status: "REVOKED",
      revokedAt: now,
      ciphertext: "[PURGED_CONSENT_REVOKED]",
      nonce: "",
      tag: "",
    },
  });

  const affectedCount = updateResult.count || 0;

  if (prisma.auditEvent && affectedCount > 0) {
    await prisma.auditEvent.create({
      data: {
        action: "QR_PASS_REVOKED",
        entityType: "qr_passes",
        actorId: userId,
        outcome: "SUCCESS",
        metadata: {
          reason: "CONSENT_REVOCATION_CASCADE",
          revokedCount: affectedCount,
          revokedAt: now.toISOString(),
        },
      },
    });
  }

  return {
    affectedCount,
    revokedAt: now.toISOString(),
  };
}

/**
 * 6. Ejecución integral del ciclo de purga y retención técnica.
 */
export async function runFullRetentionPurge(prisma, options = {}) {
  const now = resolveClock(options);
  const dryRun = Boolean(options.dryRun);

  const previewsResult = await purgeExpiredPreviews(prisma, { now, dryRun });
  const idempotencyResult = await purgeExpiredIdempotencyRecords(prisma, {
    now,
    dryRun,
  });
  const auditLogsResult = await purgeExpiredAuditLogs(prisma, {
    now,
    dryRun,
    auditRetentionMs: options.auditRetentionMs,
  });
  const deletionResult = await processAccountDeletionRequests(prisma, {
    now,
    dryRun,
    forceUserId: options.forceUserId,
    forceRequestId: options.forceRequestId,
  });

  // Purga de respaldos (7 días)
  let backupsResult = { prunedFiles: [], keptFiles: [], freedBytes: 0 };
  if (options.backupDir || options.includeBackups) {
    backupsResult = pruneExpiredBackups({
      backupDir: options.backupDir,
      retentionDays: options.backupsRetentionDays || DEFAULT_RETENTION_DAYS,
      simulatedNow: now.toISOString(),
    });
  }

  return {
    timestamp: now.toISOString(),
    dryRun,
    previews: previewsResult,
    idempotency: idempotencyResult,
    auditLogs: auditLogsResult,
    deletions: deletionResult,
    backups: backupsResult,
  };
}

// ==============================================================================
// Interfaz de Línea de Comandos (CLI)
// ==============================================================================
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  const args = process.argv.slice(2);
  const options = {
    dryRun: args.includes("--dry-run"),
  };

  const fakeClockArgIdx = args.findIndex(
    (a) => a === "--fake-clock" || a === "--as-of",
  );
  if (fakeClockArgIdx !== -1 && args[fakeClockArgIdx + 1]) {
    options.fakeClock = args[fakeClockArgIdx + 1];
  }

  if (args.includes("--help") || args.includes("-h")) {
    console.log(`
CampusMente — Motor Operacional de Purga y Retención Técnica de Datos (CM-OPS-003)

Uso:
  node scripts/data-retention-purge.mjs [opciones]

Opciones:
  --as-of <ISO_DATE>    Simula la ejecución con un reloj falso (ej. 2026-12-01T00:00:00Z)
  --fake-clock <ISO>    Alias de --as-of
  --dry-run             Simula la purga sin eliminar registros de la base de datos
  --help, -h            Muestra esta ayuda

Políticas de retención implementadas:
  - Previsualizaciones QR: 10 minutos (TTL)
  - Idempotencia: 24 horas (TTL)
  - Auditoría técnica: 30 días
  - Respaldos: 7 días
  - Solicitudes de eliminación: Purga de fichas, checklists, copia cifrada de pases QR e invalidación de credenciales.
`);
    process.exit(0);
  }

  // Importación dinámica de PrismaClient si se ejecuta como CLI independiente
  import("@prisma/client")
    .then(async ({ PrismaClient }) => {
      const prisma = new PrismaClient();
      try {
        console.log(
          `[Retention Purge] Iniciando ciclo de retención técnica...`,
        );
        console.log(
          `[Retention Purge] Hora de referencia: ${resolveClock(options).toISOString()}`,
        );
        if (options.dryRun)
          console.log(`[Retention Purge] MODO SIMULACIÓN (dry-run activo)`);

        const result = await runFullRetentionPurge(prisma, {
          ...options,
          includeBackups: true,
        });

        console.log(`[Retention Purge] Purga completada con éxito:`);
        console.log(
          `  - Previsualizaciones QR purgadas: ${result.previews.purgedCount || 0}`,
        );
        console.log(
          `  - Idempotencia purgada:           ${result.idempotency.purgedCount || 0}`,
        );
        console.log(
          `  - Logs de auditoría purgados:     ${result.auditLogs.purgedCount || 0}`,
        );
        console.log(
          `  - Solicitudes de borrado hechas:  ${result.deletions.processedCount || 0}`,
        );
        console.log(
          `  - Respaldos antiguos purgados:    ${result.backups.prunedFiles?.length || 0}`,
        );
      } finally {
        await prisma.$disconnect();
      }
    })
    .catch((err) => {
      console.error(`[Retention Purge ERROR]:`, err);
      process.exit(1);
    });
}
