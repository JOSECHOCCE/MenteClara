import type { PrismaClient } from "@prisma/client";
import {
  SeedModuleId,
  SYNTHETIC_SEED_TAG,
  UserRole,
  AccountStatus,
  CANONICAL_CONSENT_VERSIONS,
  type SeedModuleResult,
} from "@campusmente/contracts";
import type { ModuleSeeder } from "./seed-types.js";

/**
 * UUID v4 determinístico para el evento de auditoría de inicialización sintética de Identidad
 */
export const F1_IDENTITY_AUDIT_ID = "00000000-0000-4000-8000-000000000002";

/**
 * Hash sintético seguro de demostración para contraseñas de perfiles semilla ("Demo1234!")
 */
export const SYNTHETIC_PASSWORD_HASH =
  "$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHRmb3JkZW1v$CampusMente2026SyntheticPasswordHash";

/**
 * Catálogo canónico de los 4 roles del sistema
 */
export const CANONICAL_ROLES = [
  {
    code: UserRole.STUDENT,
    name: "Estudiante",
    description:
      "Estudiante universitario con acceso a evaluaciones, biblioteca y orientación",
  },
  {
    code: UserRole.PSYCHOLOGIST,
    name: "Psicólogo",
    description:
      "Profesional de salud mental con acceso a revisión de fichas y orientación clínica",
  },
  {
    code: UserRole.CLINICAL_REVIEWER,
    name: "Revisor Clínico",
    description:
      "Especialista clínico para aprobación y supervisión de contenidos y pautas",
  },
  {
    code: UserRole.ADMIN,
    name: "Administrador",
    description:
      "Administrador del sistema técnico y operativo, con aislamiento clínico estricto",
  },
];

/**
 * Perfiles sintéticos representativos de Fase 1 (CM-FND-012, CM-IDN-001)
 */
export const F1_SYNTHETIC_USERS = [
  {
    email: "student.a@unsch.edu.pe",
    fullName: `Estudiante Sintético A (${SYNTHETIC_SEED_TAG})`,
    role: UserRole.STUDENT,
    status: AccountStatus.ACTIVE,
  },
  {
    email: "student.b@unsch.edu.pe",
    fullName: `Estudiante Sintético B (${SYNTHETIC_SEED_TAG})`,
    role: UserRole.STUDENT,
    status: AccountStatus.ACTIVE,
  },
  {
    email: "psychologist.a@unsch.edu.pe",
    fullName: `Dra. Elena Prado (${SYNTHETIC_SEED_TAG})`,
    role: UserRole.PSYCHOLOGIST,
    status: AccountStatus.ACTIVE,
  },
  {
    email: "psychologist.b@unsch.edu.pe",
    fullName: `Lic. Mateo Quispe (${SYNTHETIC_SEED_TAG})`,
    role: UserRole.PSYCHOLOGIST,
    status: AccountStatus.ACTIVE,
  },
  {
    email: "reviewer.clinical@unsch.edu.pe",
    fullName: `Dra. Rosa Mendoza (${SYNTHETIC_SEED_TAG})`,
    role: UserRole.CLINICAL_REVIEWER,
    status: AccountStatus.ACTIVE,
  },
  {
    email: "admin.system@unsch.edu.pe",
    fullName: `Admin Sistema (${SYNTHETIC_SEED_TAG})`,
    role: UserRole.ADMIN,
    status: AccountStatus.ACTIVE,
  },
  {
    email: "student.suspended@unsch.edu.pe",
    fullName: `Estudiante Suspendido (${SYNTHETIC_SEED_TAG})`,
    role: UserRole.STUDENT,
    status: AccountStatus.SUSPENDED,
  },
];

/**
 * Seeder modular de Identidad, Roles y Usuarios Sintéticos (CM-IDN-001)
 */
export const identitySeeder: ModuleSeeder = {
  moduleId: SeedModuleId.F1_IDENTITY,
  description:
    "Crea los 4 roles canónicos y los 7 usuarios sintéticos representativos para pruebas de roles, autenticación y privacidad",

  async seed(prisma: PrismaClient): Promise<SeedModuleResult> {
    let created = 0;
    let updated = 0;

    // 1. Sembrar roles canónicos
    const roleMap = new Map<string, string>();
    for (const r of CANONICAL_ROLES) {
      const existingRole = await prisma.role.findUnique({
        where: { code: r.code },
      });

      if (!existingRole) {
        const createdRole = await prisma.role.create({
          data: {
            code: r.code,
            name: r.name,
            description: r.description,
          },
        });
        roleMap.set(r.code, createdRole.id);
        created++;
      } else {
        roleMap.set(r.code, existingRole.id);
      }
    }

    // 2. Sembrar usuarios sintéticos y asignar sus roles
    for (const u of F1_SYNTHETIC_USERS) {
      const existingUser = await prisma.user.findUnique({
        where: { email: u.email },
        include: { userRoles: true },
      });

      const roleId = roleMap.get(u.role);
      if (!roleId) continue;

      if (!existingUser) {
        await prisma.user.create({
          data: {
            email: u.email,
            passwordHash: SYNTHETIC_PASSWORD_HASH,
            fullName: u.fullName,
            status: u.status,
            userRoles: {
              create: {
                roleId,
                assignedBy: "identitySeeder",
              },
            },
          },
        });
        created++;
      } else {
        // Actualizar datos de prueba si ya existe (idempotencia)
        await prisma.user.update({
          where: { id: existingUser.id },
          data: {
            fullName: u.fullName,
            status: u.status,
          },
        });

        const hasRole = existingUser.userRoles.some(
          (ur) => ur.roleId === roleId,
        );
        if (!hasRole) {
          await prisma.userRoleAssignment.create({
            data: {
              userId: existingUser.id,
              roleId,
              assignedBy: "identitySeeder",
            },
          });
        }
        updated++;
      }
    }

    // 3. Sembrar versiones canónicas de consentimiento informado (CM-IDN-009)
    for (const cv of CANONICAL_CONSENT_VERSIONS) {
      const existingCv = await prisma.consentVersion.findUnique({
        where: {
          code_version: {
            code: cv.code,
            version: cv.version,
          },
        },
      });

      if (!existingCv) {
        await prisma.consentVersion.create({
          data: {
            code: cv.code,
            version: cv.version,
            title: cv.title,
            description: cv.description,
            contentMarkdown: cv.contentMarkdown,
            requiredFor: cv.requiredFor,
            status: cv.status,
          },
        });
        created++;
      }
    }

    // 4. Registrar evento de auditoría de bootstrap determinístico
    await prisma.auditEvent.upsert({
      where: { id: F1_IDENTITY_AUDIT_ID },
      update: {
        outcome: "SUCCESS",
        metadata: {
          syntheticUsersCount: F1_SYNTHETIC_USERS.length,
          canonicalRolesCount: CANONICAL_ROLES.length,
          marker: SYNTHETIC_SEED_TAG,
        },
      },
      create: {
        id: F1_IDENTITY_AUDIT_ID,
        action: "IDENTITY_BOOTSTRAP_SEEDED",
        entityType: "IDENTITY",
        entityId: "f1-identity-seed",
        actorId: "system",
        actorRole: "SYSTEM",
        outcome: "SUCCESS",
        metadata: {
          syntheticUsersCount: F1_SYNTHETIC_USERS.length,
          canonicalRolesCount: CANONICAL_ROLES.length,
          marker: SYNTHETIC_SEED_TAG,
        },
      },
    });
    created++;

    return {
      moduleId: SeedModuleId.F1_IDENTITY,
      created,
      updated,
      skipped: 0,
    };
  },

  async reset(prisma: PrismaClient): Promise<{ cleared: number }> {
    const syntheticEmails = F1_SYNTHETIC_USERS.map((u) => u.email);

    // Borrado acotado exclusivamente de los usuarios sintéticos
    const deletedUsers = await prisma.user.deleteMany({
      where: { email: { in: syntheticEmails } },
    });

    // Limpiar el evento de auditoría del seed si existe
    await prisma.auditEvent
      .delete({
        where: { id: F1_IDENTITY_AUDIT_ID },
      })
      .catch(() => null);

    return { cleared: deletedUsers.count + 1 };
  },
};
