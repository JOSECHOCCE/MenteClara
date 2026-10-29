# Evidencia CM-RUL-002: Gestionar configuraciones de reglas por instrumento

| Campo               | Valor                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-RUL-002                                                                                                      |
| **Bloque**          | F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis (Motor Clínico)     |
| **Fecha**           | 2026-10-28                                                                                                      |
| **Estado**          | VERIFICADO                                                                                                      |
| **Criterios Clave** | RF-RULE-06/CA-01..03, RNF-MOD-03, RNF-MOD-05, HU-EVAL-05, DOC-22 §5                                           |

---

## 1. Contexto y Objetivos

Para asegurar la validez psicométrica, la auditabilidad clínica y el determinismo matemático en la interpretación de los instrumentos psicométricos (PHQ-9 y GAD-7) en **CampusMente v2**, la tarea **CM-RUL-002** implementa la gestión integral de configuraciones y umbrales por instrumento:

1. **Definición de Umbrales Orientativos Continuos (`RF-RULE-06/CA-01`, `CA-02`):**
   - Validación matemática pura de rangos continuos sin solapamientos ni brechas (`validateThresholdRanges`).
   - Cobertura completa obligatoria desde el puntaje mínimo (0) hasta el puntaje máximo del instrumento (27 para PHQ-9, 21 para GAD-7).
   - Tipificación estricta de niveles de severidad (`OrientationLevel`: `MINIMAL`, `MILD`, `MODERATE`, `MODERATELY_SEVERE`, `SEVERE`).
   - Configuración canónica predeterminada basada en la literatura clínica formal (Kroenke et al., 2001; Spitzer et al., 2006).

2. **Ciclo de Vida Editorial y Transiciones Seguras (`RF-RULE-06/CA-03`, `RNF-MOD-05`):**
   - Estados formales: `DRAFT` -> `IN_REVIEW` -> `APPROVED` -> `PUBLISHED` -> `ARCHIVED`.
   - Reglas de transición con matriz de autorización (`canTransitionRuleStatus`).
   - Roles autorizados para crear borradores y solicitar revisión: `PSYCHOLOGIST`, `CLINICAL_REVIEWER`, `ADMIN`.
   - Roles requeridos para aprobar (`/approve`), publicar (`/publish`) y archivar (`/archive`): exclusivamente `CLINICAL_REVIEWER` o `ADMIN`.
   - Bloqueo estricto para el rol `STUDENT` (Forbidden 403).

3. **Inmutabilidad y Publicación Atómica (`RNF-MOD-03`):**
   - Transacción atómica en PostgreSQL: al publicar una versión aprobada, se archiva de forma automática e inmediata la versión previa vigente (`ARCHIVED`, `validTo = now()`), evitando cualquier solapamiento temporal de reglas activas.
   - Restricción de inmutabilidad: las configuraciones publicadas o archivadas no pueden modificarse in situ.

4. **Persistencia y Modelado Relacional (`prisma/schema.prisma`):**
   - Modelo `RuleConfiguration` (`rule_configurations`) con relaciones foráneas a `ClinicalInstrument` y `User` (creador y aprobador).
   - Campo `thresholds` serializado en JSON estructurado tipado.
   - Fechas de vigencia (`valid_from`, `valid_to`), fecha de publicación (`published_at`) y referencia de revisión clínica (`review_reference`).

---

## 2. Componentes Implementados

### 2.1 Contratos Puros (`packages/contracts/src/rules.ts` e `index.ts`)
- Enums: `RuleConfigurationStatus`, `OrientationLevel`.
- Interfaces: `ThresholdRange`, `ThresholdValidationResult`, `EvaluationThresholdResult`.
- Umbrales canónicos: `CANONICAL_PHQ9_THRESHOLDS` (0..4, 5..9, 10..14, 15..19, 20..27) y `CANONICAL_GAD7_THRESHOLDS` (0..4, 5..9, 10..14, 15..21).
- Funciones puras:
  - `validateThresholdRanges(thresholds, maxScore)`: Verifica continuidad 0..maxScore, orden ascendente, ausencia de huecos y ausencia de solapamientos.
  - `evaluateScoreThreshold(score, thresholds)`: Evaluación determinista de puntaje contra los rangos configurados.
  - `canTransitionRuleStatus(currentStatus, targetStatus, userRole)`: Matriz de transiciones permitidas y roles autorizados.

### 2.2 Modelo de Base de Datos (`prisma/schema.prisma`)
- Tabla `rule_configurations` con llave foránea a `clinical_instruments(id)` y `users(id)`.
- Restricción única e índices por estado, instrumento y vigencia.

### 2.3 Módulo NestJS (`apps/api/src/detection/`)
- `RuleConfigurationService`: Métodos `createDraft`, `updateDraft`, `submitReview`, `approve`, `publish`, `archive`, `getActiveConfigurationByInstrument`, `getConfigurationsByInstrument`, `getConfigurationById`.
- `RuleConfigurationController`: Endpoints REST con `RolesGuard` y `CsrfGuard`.
- DTOs Zod: `createRuleConfigurationDtoSchema`, `updateRuleConfigurationDtoSchema`, `approveRuleConfigurationDtoSchema`.

---

## 3. Métricas Canónicas de Verificación

| Métrica | Valor | Detalle |
| :--- | :--- | :--- |
| **(1) Previas** | 621 pruebas | 116 en `@campusmente/contracts`, 505 en `@campusmente/api` |
| **(2) Nuevas** | 25 pruebas | 11 en `rules.spec.ts`, 5 en `rule-configuration-model.spec.ts`, 9 en `rule-configurations.api.spec.ts` |
| **(3) Total acumulado** | 641 pruebas | 127 en Contracts + 514 en API (+ 12 skipped en API) |
| **(4) Pass / Fail** | **100% PASS** | 0 fallos en Contracts y API |

---

## 4. Archivos Modificados / Creados

- `packages/contracts/src/rules.ts` (nuevo)
- `packages/contracts/src/rules.spec.ts` (nuevo)
- `packages/contracts/src/index.ts` (exportaciones canónicas)
- `prisma/schema.prisma` (modelo `RuleConfiguration` y relaciones)
- `apps/api/src/detection/dto/rule-configuration.dto.ts` (nuevo)
- `apps/api/src/detection/rule-configuration.service.ts` (nuevo)
- `apps/api/src/detection/rule-configuration.controller.ts` (nuevo)
- `apps/api/src/detection/detection.module.ts` (nuevo)
- `apps/api/src/detection/index.ts` (nuevo)
- `apps/api/src/app.module.ts` (registro de `DetectionModule`)
- `apps/api/test/rule-configuration-model.spec.ts` (nuevo)
- `apps/api/test/rule-configurations.api.spec.ts` (nuevo)

---

## 5. Conclusión y Siguiente Tarea

La tarea **CM-RUL-002** ha sido verificada de forma exhaustiva con pruebas unitarias, de esquema y de integración API end-to-end con seguridad CSRF y control de roles.

Siguiente tarea a implementar:
**CM-RUL-003: Calcular PHQ-9 localmente** (`RF-RULE-01`, `RNF-REL-01`, `HU-EVAL-05`), implementando el motor determinista local para cálculo de puntajes del PHQ-9, regla ética incondicional del ítem 9 y directivas orientativas sin cajas negras.
