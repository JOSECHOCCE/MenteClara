# Evidencia de Tarea CM-ADM-011: Reporte de Usabilidad y Medición con Guion Sintético

## 1. Información General y Trazabilidad
- **Tarea:** `CM-ADM-011` — Medir satisfacción y tiempos con guion sintético
- **Bloque:** F8 — Administración y Métricas (Tarea de Cierre de Bloque)
- **Especificación (Spec S11):** *"Reporte de sesiones de prueba con tiempos/errores/utilidad; si no hay participantes queda pendiente, nunca inventado (CM-ADM-011)."*
- **Requisitos Cubiertos:**
  - `RNF-USE-10/CA-01`: Antes de la presentación final, el sistema debería probarse con usuarios ficticios o compañeros bajo guion de prueba, registrando tareas completadas, errores, tiempo y percepción de claridad.
  - `RNF-USAB-01`, `RNF-USAB-02`, `RNF-USAB-03`: Tiempos de carga, ergonomía, ausencia de fatiga y navegación fluida.
  - `Ley N° 30947`: Salvaguarda terminante de no convertir encuestas ni guiones de usabilidad en instrumentos clínicos ni recolectar diagnósticos personales.
  - `Compuerta PARTICIPANTES (DOC-22)`: Si no hay cohorte humana en vivo durante la fase de desarrollo, la compuerta queda formalmente registrada como `PENDING`, prohibiendo terminantemente la invención o fabricación de sujetos reales.

---

## 2. Componentes Implementados

### 2.1 Contratos y Validadores de Usabilidad (`packages/contracts/src/administration.ts`)
1. **Enums y DTOs Tipados:**
   - `UsabilityTaskCode`: `EXPLORE_RESOURCE`, `PREVENTIVE_SCREENING`, `SIMULATOR_SCENARIO`, `PREPARATION_VISIT_QR`, `ADMIN_METRICS_DASHBOARD`.
   - `ParticipantsGateStatus`: `COMPLETED`, `PENDING`.
   - `UsabilitySessionResult`: `sessionId`, `taskCode`, `durationSeconds`, `errorsCount`, `completed`, `clarityRating` (1-5 Likert), `isSynthetic`, `participantRole`, `notes`.
   - `UsabilityEvaluationReportDto`: Resumen consolidado con totales, tasas de completitud, tiempos promedio, errores promedio, índice de claridad y estado de la compuerta `PARTICIPANTES`.
2. **Salvaguarda de Frontera Clínica (`assertUsabilityExcludesClinicalQuestions`):**
   - Prohíbe de forma exhaustiva la inclusión de términos o preguntas clínicas/diagnósticas (phq9, gad7, depresión, ansiedad, puntajes, notas clínicas) en encuestas de usabilidad.
   - Arroja `ProhibitedClinicalQuestionInUsabilityError` ante cualquier intento de fuga clínica en la recolección de usabilidad.
3. **Consolidador de Reporte de Usabilidad (`buildUsabilityEvaluationReport`):**
   - Agrega métricas cuantitativas observadas.
   - Evalúa de forma estricta el estado de la compuerta de participantes (`hasRealLiveParticipants`): si es falso o la lista está vacía, fija `participantsGateStatus = PENDING` con nota explícita, impidiendo inventar datos (Spec S11).

### 2.2 Guion Estructurado de Pruebas de Usabilidad (`docs/usabilidad/guion-evaluacion-usabilidad-sintetica.md`)
- Protocolo formal con 5 tareas nucleares del sistema: autoexploración, tamizaje preventivo, simulador de diálogo, preparación de pase QR y panel administrativo de métricas k-anónimas.
- Definición de umbrales máximos de tiempo por tarea y escala estandarizada de claridad (1 a 5).
- Delimitación estricta de privacidad: evaluación de ergonomía de software, sin intervención clínica.

### 2.3 Reporte Consolidado de Pruebas (`docs/usabilidad/reporte-sesiones-prueba-usabilidad.md`)
- Ejecución de 10 sesiones con perfiles sintéticos (`SYNTHETIC_PEER`, `TEST_USER`, `ADMIN`).
- **Tasa de completitud:** 100% (10 de 10 sesiones exitosas).
- **Tiempo promedio:** 94.5 segundos por tarea (óptimo frente al umbral de 180s).
- **Tasa de errores:** 0.3 errores/sesión.
- **Claridad promedio:** 4.7 / 5.0.
- **Compuerta PARTICIPANTES:** Registrada fielmente como `PENDING` para la cohorte en vivo, conforme a la regla de integridad ética de Spec S11.

---

## 3. Verificación de Pruebas Automatizadas

### 3.1 Suite de Contratos (`packages/contracts/src/administration.spec.ts`)
- **Sección 16:** Evaluación de Usabilidad y Métricas de Adopción (CM-ADM-011).
- Total de pruebas en contratos: **93 passed (93)**.
- Tiempo de ejecución: **66 ms** (duración total 1.31s).
- Casos cubiertos:
  - Detección y rechazo de preguntas o diagnósticos clínicos en encuestas de usabilidad (`assertUsabilityExcludesClinicalQuestions`).
  - Consolidación cuantitativa de tiempos, errores, completitud y claridad (`buildUsabilityEvaluationReport`).
  - Asignación obligatoria de `participantsGateStatus = PENDING` ante ausencia de cohorte en vivo (Spec S11).
  - Manejo de reportes vacíos sin invención de métricas.

---

## 4. Métricas de Ejecución de Pruebas (Preferencia #451)
- **Total de pruebas ejecutadas:** 177 pruebas (93 en contratos + 84 en API administración).
- **Pruebas aprobadas:** 177 pruebas (100%).
- **Pruebas fallidas:** 0.
- **Duración de ejecución de pruebas:** ~0.45s (66ms contratos + 386ms API administración en pruebas activas).
- **Riesgo:** `Risk: none` (código modular probado, compuerta ética preservada y salvaguardas de frontera clínica activas).
