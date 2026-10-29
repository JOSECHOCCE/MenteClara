# Evidencia de Implementación: CM-EVA-001 — Modelar versiones fijadas y contratos de evaluación

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-EVA-001` |
| **Título** | Modelar versiones fijadas y contratos de evaluación |
| **Bloque / Sub-bloque** | F3 — Evaluaciones e Instrumentos Clínicos / Sesión de Evaluación y Fijación Inmutable |
| **Criterios Clave** | RF-EVAL-01/CA-01..03, RF-EVAL-06/CA-01..03, RF-RULE-07/CA-01..02, HU-EVAL-01/CA-01..02, HU-EVAL-02/CA-01..03, Ley N° 30947, DOC-09 §6, DOC-22 §4 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-28 |

---

## 2. Resumen de lo Implementado

Se implementó el modelado de persistencia relacional, los contratos puros de dominio y los servicios para inicializar sesiones de evaluación psicométrica con fijación inmutable de versiones de instrumentos y reglas:

1. **Esquema de Persistencia Prisma (`prisma/schema.prisma`):**
   - **`Assessment` (tabla `assessments`):**
     * Identificador UUID v4 y vinculación al estudiante propietario (`userId` con relación `User.assessments`).
     * Estados de ciclo de vida (`DRAFT`, `SUBMITTED`, `PROCESSED`, `CRISIS_ROUTED`, `DISCARDED`).
     * Control de concurrencia optimista mediante campo `revision` (iniciando en 1).
     * Timestamps de inicio (`startedAt`), envío (`submittedAt`), procesamiento (`processedAt`) y descarte (`discardedAt`).
   - **`AssessmentInstrument` (tabla `assessment_instruments`):**
     * Fija de manera inmutable las versiones exactas del instrumento (`instrumentVersionId`, `instrumentVersionNumber`) y de la configuración de reglas (`ruleConfigurationId`, `ruleVersionNumber`) al momento de crear el borrador (`RF-RULE-07/CA-01`).
     * Impide que cambios regulatorios o editoriales futuros alteren la interpretación de una evaluación histórica (`RF-RULE-07/CA-02`).
   - **`AssessmentAnswer` (tabla `assessment_answers`):**
     * Persistencia individual por ítem (`itemCode`, `numericValue`, `textValue`, `isPreferNotToAnswer`).
     * Restricción única por `(assessmentId, itemCode)`.
   - **`AssessmentResult` (tabla `assessment_results`):**
     * Almacenamiento local del resultado psicométrico procesado (`score`, `orientationLevel`, `ruleVersionApplied`, `explanationSnapshot`).

2. **Contratos Puros de Dominio (`packages/contracts/src/assessment.ts`):**
   - Enums: `AssessmentStatus`, `AssessmentType`.
   - Interfaces: `FixedInstrumentBinding`, `AssessmentAnswerItem`, `AssessmentDraftDto`, `AssessmentResultItemDto`.
   - Constante formal `CANONICAL_ASSESSMENT_DISCLAIMER`: Informa el carácter orientativo y no diagnóstico bajo la Ley N° 30947 (`RF-EVAL-01/CA-02`).
   - Validador `validateAssessmentAnswerValue`: Verifica rangos permitidos [0..3] e integridad numérica (`RF-EVAL-06/CA-03`).
   - Validador `validateAssessmentCompleteness`: Exige respuesta obligatoria a todos los ítems antes de procesar el resultado final (`RF-EVAL-06/CA-01`), permitiendo la opción de no responder voluntariamente (`HU-EVAL-02`).

3. **Servicio y Controlador API NestJS (`apps/api/src/assessment/`):**
   - DTO validado en [assessment.dto.ts](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/assessment/dto/assessment.dto.ts).
   - [AssessmentService](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/assessment/assessment.service.ts):
     * `createDraft`: Valida consentimiento de privacidad vigente aceptado (`HU-EVAL-01/CA-02`, retornando 422 `CONSENT_REQUIRED` si falta); resuelve y fija versiones publicadas de instrumentos (`PHQ9`, `GAD7`); crea el registro en Prisma e inicializa el borrador en `revision: 1`; emite auditoría `ASSESSMENT_DRAFT_CREATED`.
     * `getDraftById`: Recupera el borrador aplicando salvaguarda Anti-IDOR (`RNF-SEC-04` / 403 Forbidden para usuarios ajenos).
   - [AssessmentController](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/assessment/assessment.controller.ts):
     * `POST /assessments/drafts`: Creación de borrador protegido por sesión y CSRF.
     * `GET /assessments/drafts/:id`: Consulta de borrador propio.
   - Registro en [AssessmentModule](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/assessment/assessment.module.ts).

---

## 3. Matriz de Cumplimiento de Criterios

| Criterio | Exigencia | Implementación y Verificación |
| :--- | :--- | :--- |
| **RF-EVAL-01/CA-01** | La evaluación se asocia al estudiante autenticado | `Assessment.userId` vinculado a `user.id`. Verificado en prueba de integración. |
| **RF-EVAL-01/CA-02** | El sistema informa que el resultado es orientativo y no diagnóstico | Retorna `CANONICAL_ASSESSMENT_DISCLAIMER` citando Ley N° 30947. |
| **RF-EVAL-01/CA-03** | Estudiante puede abandonar antes de enviar sin procesar clasificación final | El borrador permanece en `status: "DRAFT"` sin emitir resultados ni pases QR. |
| **RF-EVAL-06/CA-01..03** | No calcular si faltan respuestas, no permitir fuera de rango | `validateAssessmentAnswerValue` y `validateAssessmentCompleteness` bloquean envíos incompletos o fuera de [0..3]. |
| **RF-RULE-07/CA-01..02** | Conserva versiones fijadas de reglas e instrumentos | `AssessmentInstrument` fija números de versión inmutables al iniciar la evaluación. |
| **HU-EVAL-01/CA-01..02** | Inicio con consentimiento vigente; 422 si falta consentimiento | Valida `UserConsent` para `GENERAL_PRIVACY`; retorna 422 `CONSENT_REQUIRED` si no ha sido aceptado. |

---

## 4. Métricas Canónicas de Pruebas

| Métrica | Cantidad | Detalle |
| :--- | :---: | :--- |
| **Pruebas previas** | **766** | Monorepo base acumulado hasta CM-CRI-004 (+12 skipped en API) |
| **Pruebas nuevas** | **19** | 11 en contracts (`assessment.spec.ts`), 8 en integración API (`assessment-draft.api.spec.ts`) |
| **Total acumulado** | **785** | 194 en `@campusmente/contracts` + 591 en `@campusmente/api` (+12 skipped en API = 797 total) |
| **Resultado** | **100% PASS** | 0 fallos, 0 errores en suites focalizadas |

---

## 5. Archivos Creados / Modificados

- `prisma/schema.prisma`: Modelos `Assessment`, `AssessmentInstrument`, `AssessmentAnswer`, `AssessmentResult` y relaciones en `User`, `ClinicalInstrument`, `InstrumentVersion`, `RuleConfiguration`.
- `packages/contracts/src/assessment.ts`: Dominio puro de evaluaciones, fijación de versiones y validadores.
- `packages/contracts/src/assessment.spec.ts`: 11 pruebas unitarias de contratos, rangos y completitud.
- `packages/contracts/src/index.ts`: Re-exportación de contratos de evaluación.
- `apps/api/src/assessment/dto/assessment.dto.ts`: DTOs validados con Zod.
- `apps/api/src/assessment/assessment.service.ts`: Lógica de negocio de inicialización de borrador, fijación y Anti-IDOR.
- `apps/api/src/assessment/assessment.controller.ts`: Endpoints `/assessments/drafts` y `/assessments/drafts/:id`.
- `apps/api/src/assessment/assessment.module.ts`: Declaración y exportación de controlador y servicio.
- `apps/api/src/assessment/index.ts`: Re-exportación de nuevos artefactos.
- `apps/api/test/assessment-draft.api.spec.ts`: 8 pruebas de integración API.
- `docs/evidencias/eva-001-fixed-versions-assessment-contracts.md`: Este documento de evidencia.

---

## 6. Risk Assessment

`Risk: item 1 (Data or irreversible effects)` — Se incorporaron las entidades centrales del dominio de evaluaciones en Prisma (`assessments`, `assessment_instruments`, `assessment_answers`, `assessment_results`). Las adiciones son puramente aditivas, garantizan integridad referencial estricta y aplican fijación inmutable de versiones para auditoría histórica.
