# Evidencia de Implementación: CM-CRI-001 — Versionar protocolo y contactos demo

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-CRI-001` |
| **Título** | Versionar protocolo y contactos demo |
| **Bloque / Sub-bloque** | F2 — Contenido, Reglas y Crisis / Sub-bloque C: Protocolo de Crisis y Seguridad Inmediata |
| **Criterios Clave** | RF-CRISIS-04/CA-01..03, RF-CRISIS-07/CA-01..02, HU-CRISIS-02/CA-01..02, HU-CRISIS-03/CA-01, Ley N° 30947, DOC-22 §6 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-28 |

---

## 2. Resumen de lo Implementado

Se implementó el sistema completo y versionado de protocolos de crisis y directorio de contactos de auxilio inmediato:

1. **Contratos Puros de Dominio (`@campusmente/contracts`):**
   - Tipologías formales de canales en enum `CrisisContactChannel`: `NATIONAL_HOTLINE`, `CAMPUS_WELLBEING`, `COMMUNITY_CENTER`, `AMBULANCE`, `POLICE`.
   - Ciclo de vida estricto en enum `CrisisProtocolStatus`: `DRAFT`, `IN_REVIEW`, `APPROVED`, `PUBLISHED`, `ARCHIVED`.
   - Interfaces `EmergencyContact`, `CrisisProtocolDefinition`, `CrisisProtocolVersionDefinition` y `ActiveCrisisGuidanceResponse`.
   - Descargo legal y ético canónico formal (`CANONICAL_CRISIS_DISCLAIMER`) según la Ley N° 30947.
   - Contactos oficiales peruanos canónicos verificados (`CANONICAL_EMERGENCY_CONTACTS`): Línea 113 opción 5 MINSA (24/7), Bienestar Universitario UNSCH (066-312230), SAMU (106) y PNP (105).
   - Validadores de dominio puros:
     - `validateEmergencyContact`: Exige nombre, teléfono no inventado (`RF-CRISIS-04/CA-01`), fuente obligatoria (`RF-CRISIS-07/CA-02`) y fecha de validación profesional para producción (`RF-CRISIS-04/CA-02`).
     - `validateCrisisProtocolForPublishing`: Prohíbe publicación directa de borradores sin revisión previa (`RF-CRISIS-07/CA-01`), exige guía empática general, pasos inmediatos y al menos un contacto validado.

2. **Modelo de Persistencia Prisma (`prisma/schema.prisma`):**
   - `CrisisProtocol`: Código único (`code`), título, descripción, `currentVersionId`, timestamps y relación con versiones.
   - `CrisisProtocolVersion`: Versión secuencial (`versionNumber`), guía empática general (`generalGuidance`), pasos secuenciales estructurados (`immediateSteps` JsonB), estado de ciclo de vida (`status`), fuente institucional obligatoria (`sourceReference`), flag `isDemo`, vigencias temporales (`validFrom`, `validTo`, `publishedAt`, `archivedAt`), creador/aprobador y constraint único compuesto `[protocolId, versionNumber]`.
   - `EmergencyContact`: Datos de contacto, canal, disponibilidad, dirección, fuente verificable (`source`), fecha de validación (`validatedAt`), profesional validador (`validatedByUserId`), orden de prioridad (`priorityOrder`) y flag `isDemo`.
   - Relaciones inversas en el modelo `User` para auditoría y autoría.

3. **Módulo API NestJS (`apps/api/src/crisis/`):**
   - Esquemas Zod y DTOs en `crisis.dto.ts`.
   - `CrisisProtocolService`:
     - Consulta pública (`getActiveProtocol`, `getActiveContacts`): Provee la guía vigente. Si no existe versión publicada en demo, devuelve el protocolo canónico de contingencia con advertencia explícita (`RF-CRISIS-04/CA-03`) y contactos oficiales peruanos sin inventar números (`RF-CRISIS-04/CA-01`).
     - Flujo editorial: `createProtocol` (inicia en `DRAFT`), `createVersion`, `updateVersion`, `submitVersionForReview` (`DRAFT` -> `IN_REVIEW`), `approveVersion` (`IN_REVIEW` -> `APPROVED`), `publishVersion` (reemplazo y archivado atómico de versión previa, `APPROVED` -> `PUBLISHED`), `archiveVersion`.
     - Registro de auditoría inmutable en `AuditService`.
   - `CrisisProtocolController`:
     - `@Public()` `GET /crisis/protocol/active` y `GET /crisis/contacts`: Acceso directo e inmediato para estudiantes sin exigir completar cuestionarios ni login (HU-CRISIS-03/CA-01).
     - Protegido (`@Roles(UserRole.CLINICAL_REVIEWER)`): Endpoints editoriales y de versionado.

---

## 3. Métricas Canónicas de Pruebas

| Métrica | Cantidad | Detalle |
| :--- | :---: | :--- |
| **Pruebas previas** | **690** | Monorepo base acumulado hasta CM-RUL-005 (+12 skipped) |
| **Pruebas nuevas** | **29** | 12 en contracts, 8 en DMMF/DTOs, 9 en integración API |
| **Total acumulado** | **719** | Pruebas pasando exitosamente (+12 skipped = 731 total) |
| **Resultado final** | **100% PASS** | Cero fallos, cero regresiones |

---

## 4. Archivos Creados y Modificados

- `packages/contracts/src/crisis.ts` *(creado)*
- `packages/contracts/src/crisis.spec.ts` *(creado)*
- `packages/contracts/src/index.ts` *(modificado - exporta crisis)*
- `prisma/schema.prisma` *(modificado - modelos CrisisProtocol, CrisisProtocolVersion, EmergencyContact)*
- `apps/api/src/crisis/dto/crisis.dto.ts` *(creado)*
- `apps/api/src/crisis/crisis-protocol.service.ts` *(creado)*
- `apps/api/src/crisis/crisis-protocol.controller.ts` *(creado)*
- `apps/api/src/crisis/crisis.module.ts` *(creado)*
- `apps/api/src/crisis/index.ts` *(creado)*
- `apps/api/src/app.module.ts` *(modificado - importa CrisisModule)*
- `apps/api/test/crisis-model.spec.ts` *(creado)*
- `apps/api/test/crisis-protocol.api.spec.ts` *(creado)*
