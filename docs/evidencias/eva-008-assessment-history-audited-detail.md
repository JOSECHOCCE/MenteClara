# Evidencia de Implementación: CM-EVA-008 — Consultar historial de evaluaciones y detalle auditado

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-EVA-008` |
| **Título** | Consultar historial de evaluaciones y detalle auditado |
| **Bloque / Sub-bloque** | F3 — Evaluaciones e Instrumentos Clínicos / Historial y Auditoría de Resultados |
| **Criterios Clave** | RF-EVAL-09, RNF-SEC-03, RNF-SEC-04, HU-EVAL-06, S6, Ley N° 30947 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-28 |

---

## 2. Resumen de lo Implementado

Se implementaron los endpoints y la lógica de dominio para la consulta del historial de evaluaciones del estudiante y el detalle auditado de resultados con inmutabilidad de reglas históricas y barreras estrictas de privacidad clínica y Anti-IDOR:

1. **Contratos y DTOs (`packages/contracts/src/assessment.ts`):**
   - Interfaz `AssessmentHistoryItemDto`: Estructura para cada evaluación en el historial (`id`, `userId`, `status`, `createdAt`, `submittedAt`, `processedAt`, `instruments`, `resultsSummary`, `crisisRouted`).
   - Interfaz `AssessmentHistoryResponseDto`: Envoltorio tipado (`items`, `total`).
   - Interfaz `AssessmentDetailResponseDto`: Contrato detallado de evaluación con `fixedInstruments`, `results` almacenados, opcional `crisisGuidance` y `disclaimer` formal Ley N° 30947.

2. **Lógica de Servicio (`apps/api/src/assessment/assessment.service.ts`):**
   - Método `getMyHistory(userId)`:
     * Consulta las evaluaciones del estudiante autenticado ordenadas descendentemente por fecha de creación (`RF-EVAL-09`, `HU-EVAL-06`).
     * **Distinción de evaluaciones en crisis (`S6`):** Para evaluaciones con `status === CRISIS_ROUTED`, asigna `crisisRouted: true` y omite `resultsSummary` (suprimiendo clasificaciones diagnósticas ordinarias). Para evaluaciones `PROCESSED`, incluye el resumen de puntajes y niveles de orientación.
   - Método `getAssessmentResults(user, assessmentId)`:
     * **Salvaguarda de Privacidad Clínica (`RNF-SEC-03`, `S6`):** Prohíbe que administradores de TI (`user.roles.includes(UserRole.ADMIN)`) accedan al detalle clínico de las evaluaciones de estudiantes, respondiendo `403 Forbidden` (`CLINICAL_PRIVACY_VIOLATION`).
     * **Salvaguarda Anti-IDOR (`RNF-SEC-04`, `S6`):** Si un estudiante ajeno (`StudentB`) intenta acceder al detalle de una evaluación de otro estudiante (`StudentA`), responde `403 Forbidden` (`OWNERSHIP_VIOLATION_IDOR`).
     * **Inmutabilidad Histórica de Reglas (`RF-RULE-07`, `S6`):** Retorna los resultados (`AssessmentResult`) y explicaciones (`explanationSnapshot`) persistidos al momento del envío original. Un cambio posterior en las configuraciones o umbrales de reglas del sistema no recalcula ni altera los resultados históricos guardados.
     * **Manejo de Crisis:** Evaluaciones en `CRISIS_ROUTED` exponen la guía inmediata de crisis (`STATIC_HARD_FALLBACK_CRISIS_GUIDANCE`) con teléfonos 113 Minsa y UNSCH, sin resultados diagnósticos ordinarios (`S5`, `S6`).

3. **Endpoints de Controlador (`apps/api/src/assessment/assessment.controller.ts`):**
   - `GET /assessments/my-history`: Protegido por sesión de usuario, retorna el historial personal.
   - `GET /assessments/:id/results`: Protegido por sesión, Anti-IDOR y salvaguarda clínica de administradores.

---

## 3. Matriz de Cumplimiento de Criterios

| Criterio | Exigencia | Implementación y Verificación |
| :--- | :--- | :--- |
| **RF-EVAL-09** | Historial de evaluaciones tomadas por el estudiante | Expuesto en `GET /assessments/my-history` con listado ordenado cronológicamente. |
| **RNF-SEC-03** | Privacidad clínica estricta: Administrador no ve detalle clínico | `getAssessmentResults` rechaza peticiones de rol `ADMIN` con 403 Forbidden (`CLINICAL_PRIVACY_VIOLATION`). |
| **RNF-SEC-04** | Protección Anti-IDOR: Estudiante B no ve evaluación de Estudiante A | `getAssessmentResults` valida propiedad estricta y responde 403 Forbidden (`OWNERSHIP_VIOLATION_IDOR`). |
| **HU-EVAL-06** | Consulta de evaluaciones previas y resultados | Estudiante visualiza su historial y detalle de resultados fijados con descargo Ley N° 30947. |
| **S6** | StudentB/admin no ve detalle; cambio de reglas no altera resultado anterior; historial distingue CRISIS_ROUTED | Verificado con pruebas API: rechazo 403 a StudentB y Admin, inmutabilidad tras cambio de reglas, y marca `crisisRouted: true`. |
| **RF-RULE-07** | Inmutabilidad de versiones y reglas aplicadas | Los resultados se leen directamente del snapshot almacenado sin re-evaluar con reglas vivas. |

---

## 4. Métricas Canónicas de Pruebas

| Métrica | Cantidad | Detalle |
| :--- | :---: | :--- |
| **Pruebas previas en F3** | **59** | 20 en contracts, 39 en API (`assessment-draft.api.spec.ts`) |
| **Pruebas nuevas (CM-EVA-008)** | **9** | Pruebas 40 a 48 en `assessment-draft.api.spec.ts` |
| **Total en F3 acumulado** | **68** | 20 en contracts, 48 en API integración |
| **Tasa de éxito** | **100%** | Todas las 48 pruebas de integración pasan limpiamente |

---

## 5. Archivos Modificados / Creados

- `packages/contracts/src/assessment.ts`: Definición de `AssessmentHistoryItemDto`, `AssessmentHistoryResponseDto` y `AssessmentDetailResponseDto`.
- `apps/api/src/assessment/assessment.service.ts`: Implementación de `getMyHistory` y `getAssessmentResults` con validación Anti-IDOR, privacidad clínica e inmutabilidad.
- `apps/api/src/assessment/assessment.controller.ts`: Endpoints `GET /assessments/my-history` y `GET /assessments/:id/results`.
- `apps/api/test/assessment-draft.api.spec.ts`: 9 pruebas de integración cubriendo consultas sin sesión (401), Anti-IDOR (403), Admin TI bloqueado (403), 404, detalle auditado, inmutabilidad ante mutación de reglas y distinción de evaluaciones derivadas a crisis.

---

## 6. Risk Assessment

`Risk: item 2 (security: auth, permissions, guards) and item 3 (contracts others consume)` — La exposición de resultados y el historial de evaluaciones involucra datos sensibles de salud mental del estudiante. El riesgo de divulgación no autorizada se neutralizó verificando la sesión activa, aplicando Anti-IDOR estricto (403 para usuarios ajenos) e implementando una barrera infranqueable de Privacidad Clínica que bloquea a usuarios con rol `ADMIN` (403 `CLINICAL_PRIVACY_VIOLATION`) conforme a RNF-SEC-03 y Ley N° 30947.
