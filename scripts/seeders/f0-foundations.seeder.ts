import type { PrismaClient } from "@prisma/client";
import {
  SeedModuleId,
  SYNTHETIC_SEED_TAG,
  type SeedModuleResult,
  type SyntheticSettingDefinition,
} from "@campusmente/contracts";
import type { ModuleSeeder } from "./seed-types.js";

/**
 * UUID v4 determinístico para el evento de auditoría de inicialización sintética.
 * Garantiza reproducibilidad e idempotencia sin duplicar registros en re-ejecuciones.
 */
export const F0_BOOTSTRAP_AUDIT_ID = "00000000-0000-4000-8000-000000000001";

/**
 * Configuraciones sintéticas base de Fase 0 (SystemSetting).
 * Solo entidades migradas en F0 (audit_events y system_settings).
 * RNF-PRI-08: Toda información es explícitamente sintética y rotulada.
 */
export const F0_SYNTHETIC_SETTINGS: SyntheticSettingDefinition[] = [
  {
    key: "app.platform_name",
    scope: "SYSTEM",
    value: {
      name: "CampusMente UNSCH",
      version: "1.0.0-fnd",
      institution: "Universidad Nacional de San Cristóbal de Huamanga",
      marker: SYNTHETIC_SEED_TAG,
    },
    isSensitive: false,
  },
  {
    key: "app.demo_mode",
    scope: "DEMO",
    value: {
      enabled: true,
      syntheticVersion: "2026-F0",
      environment: "DEMO_SINTETICO",
      description: "Entorno de demostración con datos sintéticos ficticios",
      marker: SYNTHETIC_SEED_TAG,
    },
    isSensitive: false,
  },
  {
    key: "clinical.disclaimer",
    scope: "SYSTEM",
    value: {
      text: "CampusMente es una herramienta de orientación temprana universitaria y NO constituye diagnóstico clínico ni reemplaza la atención presencial.",
      strict: true,
      reference: "DOC-01_Alcance_Etico",
      marker: SYNTHETIC_SEED_TAG,
    },
    isSensitive: false,
  },
  {
    key: "crisis.emergency_contacts",
    scope: "DEMO",
    value: {
      national: "113 (Salud Mental Minsa)",
      local: "066-312230 (Unidad de Psicología y Bienestar UNSCH)",
      address: "Campus Universitario UNSCH, Pabellón de Bienestar",
      isDemo: true,
      note: "Contacto institucional de demostración ficticia",
      marker: SYNTHETIC_SEED_TAG,
    },
    isSensitive: false,
  },
  {
    key: "content.lifecycle_default",
    scope: "SYSTEM",
    value: {
      defaultStatus: "APPROVED",
      syntheticReview: true,
      marker: SYNTHETIC_SEED_TAG,
    },
    isSensitive: false,
  },
];

export class F0FoundationsSeeder implements ModuleSeeder {
  readonly moduleId = SeedModuleId.F0_FOUNDATIONS;
  readonly description =
    "Seeds fundacionales F0: configuraciones sintéticas del sistema y auditoría inicial";

  async seed(prisma: PrismaClient): Promise<SeedModuleResult> {
    const startTime = Date.now();
    let created = 0;
    let updated = 0;

    // 1. Sembrar SystemSettings de forma estrictamente idempotente (upsert por key única)
    for (const setting of F0_SYNTHETIC_SETTINGS) {
      const existing = await prisma.systemSetting.findUnique({
        where: { key: setting.key },
      });

      await prisma.systemSetting.upsert({
        where: { key: setting.key },
        update: {
          valueJson: setting.value,
          scope: setting.scope,
          isSensitive: setting.isSensitive ?? false,
          updatedBy: "seed:f0-foundations",
        },
        create: {
          key: setting.key,
          valueJson: setting.value,
          scope: setting.scope,
          isSensitive: setting.isSensitive ?? false,
          updatedBy: "seed:f0-foundations",
        },
      });

      if (existing) {
        updated++;
      } else {
        created++;
      }
    }

    // 2. Sembrar evento de auditoría de bootstrap determinístico (upsert por ID fijo)
    const existingAudit = await prisma.auditEvent.findUnique({
      where: { id: F0_BOOTSTRAP_AUDIT_ID },
    });

    await prisma.auditEvent.upsert({
      where: { id: F0_BOOTSTRAP_AUDIT_ID },
      update: {
        action: "SYSTEM_BOOTSTRAP_SEEDED",
        entityType: "SystemSetting",
        entityId: "f0_all_settings",
        actorId: "system-seed-runner",
        actorRole: "SYSTEM",
        outcome: "SUCCESS",
        metadata: {
          module: SeedModuleId.F0_FOUNDATIONS,
          marker: SYNTHETIC_SEED_TAG,
          settingsCount: F0_SYNTHETIC_SETTINGS.length,
          seededAt: new Date().toISOString(),
        },
      },
      create: {
        id: F0_BOOTSTRAP_AUDIT_ID,
        action: "SYSTEM_BOOTSTRAP_SEEDED",
        entityType: "SystemSetting",
        entityId: "f0_all_settings",
        actorId: "system-seed-runner",
        actorRole: "SYSTEM",
        outcome: "SUCCESS",
        metadata: {
          module: SeedModuleId.F0_FOUNDATIONS,
          marker: SYNTHETIC_SEED_TAG,
          settingsCount: F0_SYNTHETIC_SETTINGS.length,
          seededAt: new Date().toISOString(),
        },
      },
    });

    if (existingAudit) {
      updated++;
    } else {
      created++;
    }

    const durationMs = Date.now() - startTime;
    return {
      moduleId: this.moduleId,
      created,
      updated,
      skipped: 0,
      durationMs,
      details: {
        settingsCount: F0_SYNTHETIC_SETTINGS.length,
        bootstrapAuditId: F0_BOOTSTRAP_AUDIT_ID,
      },
    };
  }

  /**
   * Reset acotado para F0:
   * Solo elimina los registros sintéticos sembrados por este módulo.
   * No afecta datos operativos ni tablas de otros módulos.
   */
  async reset(prisma: PrismaClient): Promise<{ cleared: number }> {
    let cleared = 0;

    // Eliminar system_settings del seed
    const settingKeys = F0_SYNTHETIC_SETTINGS.map((s) => s.key);
    const deleteSettings = await prisma.systemSetting.deleteMany({
      where: { key: { in: settingKeys } },
    });
    cleared += deleteSettings.count;

    // Eliminar evento de auditoría de bootstrap
    const deleteAudit = await prisma.auditEvent.deleteMany({
      where: { id: F0_BOOTSTRAP_AUDIT_ID },
    });
    cleared += deleteAudit.count;

    return { cleared };
  }
}

export const f0FoundationsSeeder = new F0FoundationsSeeder();
