# Evidencia CM-CNT-003: Enviar a revisión, aprobar o devolver correcciones

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-CNT-003                                                                                                 |
| **Bloque**          | F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis (Módulo Editorial) |
| **Fecha**           | 2026-10-27                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | RF-CONT-03/CA-01, RF-CONT-06/CA-01, RNF-MOD-05, RNF-INT-02/CA-01, DOC-09 §10                               |

---

## 1. Contexto y Objetivos

Para asegurar la rigurosidad clínica e institucional en la publicación de recursos psicoeducativos en **CampusMente v2**, la tarea **CM-CNT-003** implementa el flujo formal de revisión por pares clínicos (*peer review*), transiciones de ciclo de vida editorial y registro inmutable de auditoría:

1. **Envío Formal a Revisión Clínica (`POST /content/versions/:versionId/submit-review`):**
   - Transiciona versiones en estado `DRAFT` o `CHANGES_REQUESTED` hacia `IN_REVIEW`.
   - Restringido a los autores y personal clínico profesional (`PSYCHOLOGIST`, `CLINICAL_REVIEWER`, `ADMIN`).
   - Rechaza intentos de postulación si la versión ya se encuentra en `IN_REVIEW`, `PUBLISHED` o `ARCHIVED`.

2. **Evaluación Clínica por Pares (`POST /content/versions/:versionId/review`):**
   - **Segregación Estricta de Funciones (Peer Review Obligatorio):** Se prohíbe terminantemente la auto-aprobación del autor (`reviewerUserId !== version.createdByUserId`). Un psicólogo no puede evaluar su propio contenido, garantizando independencia clínica.
   - Restringido a revisores clínicos y administradores (`CLINICAL_REVIEWER`, `ADMIN`).
   - Requiere que la versión esté en estado `IN_REVIEW`.
   - **Decisiones Clínicas y Transiciones:**
     - `APPROVED`: La versión transiciona a estado `APPROVED` y se asocia el identificador del revisor en `approvedByUserId`.
     - `CHANGES_REQUESTED`: La versión transiciona a `CHANGES_REQUESTED`, exigiendo obligatoriamente observaciones detalladas en `comments` para que el autor pueda subsanarlas.
     - `REJECTED`: La versión transiciona a estado terminal `ARCHIVED`.
   - Registro transaccional inmutable en la tabla `content_reviews` con fecha, revisor, decisión y comentarios.

3. **Consulta de Historial de Revisiones (`GET /content/versions/:versionId/reviews`):**
   - Permite al equipo profesional consultar el histórico cronológico de evaluaciones y retroalimentación clínica de una versión.
   - Denegado de forma estricta a estudiantes (`403 Forbidden`, `RF-CONT-03/CA-01`).

---

## 2. Componentes Implementados

### 2.1 Dominio y Contratos (`packages/contracts/src/content.ts`)
- Estado `CHANGES_REQUESTED` incorporado en `ContentVersionStatus`.
- Funciones puras de dominio:
  - `canSubmitForReview(status)`: Valida elegibilidad de postulación (`DRAFT` o `CHANGES_REQUESTED`).
  - `canReviewVersion(status)`: Valida admisibilidad de evaluación (`IN_REVIEW`).
  - `isSelfReview(authorId, reviewerId)`: Regla pura de prevención de auto-aprobación.
  - `isValidVersionStatusTransition(from, to)`: Validador determinista del grafo de estados del ciclo de vida.

### 2.2 Capa de Aplicación y API (`apps/api/src/content/`)
- `ContentService`: Métodos transaccionales `submitForReview`, `reviewVersion` y `getVersionReviews` con auditoría append-only (`AuditService.record`).
- `ContentController`: Endpoints HTTP protegidos con `@Roles` y `@UseGuards(SessionAuthGuard, RolesGuard)`.
- `dto/content.dto.ts`: Esquema de validación `submitContentReviewDtoSchema` con Zod.

### 2.3 Pruebas Automatizadas
- `packages/contracts/src/content.spec.ts`: 4 pruebas unitarias de funciones puras de transición y segregación.
- `apps/api/src/content/content.service.spec.ts`: 11 pruebas unitarias cubriendo transiciones de estado, autorrevisión prohibida, aprobaciones y rechazos.
- `apps/api/test/content-reviews.api.spec.ts`: 11 pruebas de integración E2E HTTP cubriendo autenticación, RBAC, validación Zod y aislamiento frente a estudiantes.

---

## 3. Métricas de Prueba y Verificación

| Métrica | Valor |
| --- | --- |
| **Pruebas previas en Contracts** | 89 |
| **Pruebas nuevas en Contracts** | 4 (`content.spec.ts`) |
| **Total acumulado en Contracts** | 93 (100% PASS) |
| **Pruebas previas en API** | 424 |
| **Pruebas nuevas en API (CM-CNT-003)** | 22 (11 unitarias + 11 de integración API) |
| **Total acumulado en API** | 446 (100% PASS) |
| **Resultado de Verificación** | **PASS** (Cero regresiones, typecheck y linter limpios en todo el monorepo) |
