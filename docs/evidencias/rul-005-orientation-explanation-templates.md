# Evidencia CM-RUL-005: Clasificar y explicar con plantillas versionadas

| Campo               | Valor                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-RUL-005                                                                                                      |
| **Bloque**          | F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis (Motor Clínico)     |
| **Fecha**           | 2026-10-28                                                                                                      |
| **Estado**          | VERIFICADO                                                                                                      |
| **Criterios Clave** | RF-RULE-03, RF-RULE-04, HU-EVAL-05, Ley N° 30947, DOC-22 §5                                                     |

---

## 1. Contexto y Objetivos

Para cerrar el ciclo orientativo y garantizar que los resultados de las evaluaciones psicométricas (PHQ-9 y GAD-7) se comuniquen de forma comprensible, empática, no diagnóstica y auditable en **CampusMente v2**, la tarea **CM-RUL-005** implementa el sistema de clasificación y generación de explicaciones a partir de plantillas versionadas:

1. **Explicabilidad sin Tecnicismos ni Afirmaciones Patologizantes (`RF-RULE-03`):**
   - Redacción empática, pedagógica y centrada en la vida universitaria.
   - Prohibición estricta de emitir diagnósticos definitivos o etiquetas estigmatizantes (ej. "Usted padece Trastorno Depresivo Mayor", "Enfermedad psiquiátrica"), reemplazándolas por clasificaciones orientativas de malestar emocional ("Sintomatología depresiva leve/moderada/severa", "Nivel de ansiedad leve/moderado/severo").
   - Pruebas automatizadas que verifican la ausencia de términos patologizantes prohibidos en todas las plantillas canónicas.

2. **Plantillas Versionadas por Instrumento y Nivel de Severidad (`RF-RULE-04`):**
   - Catálogo canónico inmutable `CANONICAL_ORIENTATION_TEMPLATES` que cubre todos los niveles:
     - **PHQ-9:** `MINIMAL`, `MILD`, `MODERATE`, `HIGH`, `CRITICAL`.
     - **GAD-7:** `MINIMAL`, `MILD`, `MODERATE`, `CRITICAL`.
   - Cada plantilla cuenta con:
     - `summaryTitle`: Título orientativo claro.
     - `summaryCopy`: Resumen empático de situación emocional.
     - `detailedExplanation`: Detalle comprensible del resultado y su relación con desafíos académicos/adaptativos.
     - `actionRecommendations`: Recomendaciones escalonadas de acción (rutinas de autocuidado, pausas activas, módulos de biblioteca psicoeducativa, orientación preventiva en Bienestar UNSCH, atención especializada presencial y Línea 113 opción 5 MINSA).
     - `disclaimer`: Descargo ético y legal formal no diagnóstico conforme a la Ley N° 30947.
     - `templateVersion`: Control de versión para trazabilidad psicométrica.

3. **Derivación Ética Prioritaria ante Señal Crítica (`HU-EVAL-05`):**
   - Cuando se detecta señal crítica en el ítem 9 del PHQ-9 (`criticalSignalDetected: true`), la explicación incorpora de forma incondicional y destacada la directiva prioritaria de crisis (`crisisGuidance`), orientando al estudiante a acudir de inmediato al consultorio de Bienestar Universitario o llamar gratis al 113 opción 5 del MINSA.

4. **Exposición del Contrato API (`POST /evaluations/explain`):**
   - Endpoint protegido con `CsrfGuard`, `CurrentUser` y validación estricta Zod (`explainEvaluationDtoSchema`).

---

## 2. Componentes Implementados

### 2.1 Contratos Puros (`packages/contracts/src/rules.ts`)
- Tipos e Interfaces:
  - `OrientationTemplate`
  - `GenerateExplanationInput`
  - `OrientationExplanationResult`
- Catálogo Canónico:
  - `CANONICAL_ORIENTATION_TEMPLATES` con 9 plantillas estructuradas (5 para PHQ-9 y 4 para GAD-7).
- Función Pura:
  - `generateOrientationExplanation(input)`: Generador determinista de explicaciones con soporte para plantillas personalizadas y sección de contingencia/crisis.

### 2.2 DTOs y Validación Zod (`apps/api/src/detection/dto/evaluation.dto.ts`)
- Esquema `explainEvaluationDtoSchema`: Valida `instrumentCode` ("PHQ9" o "GAD7"), `totalScore` ($\ge 0$) y `severityLevel` (`OrientationLevel`).

### 2.3 Servicio y Controlador NestJS (`apps/api/src/detection/`)
- `ClinicalEvaluationService.generateExplanation`: Ejecuta `generateOrientationExplanation`.
- `ClinicalEvaluationController.explainEvaluation`: Endpoint `POST /evaluations/explain`.

---

## 3. Métricas Canónicas de Verificación

| Métrica | Valor | Detalle |
| :--- | :--- | :--- |
| **(1) Previas** | 676 pruebas | 144 en `@campusmente/contracts`, 532 en `@campusmente/api` |
| **(2) Nuevas** | 14 pruebas | 5 en `rules.spec.ts` (plantillas y ausencia de patologización), 9 en `orientation-explanation.api.spec.ts` (API integración) |
| **(3) Total acumulado** | 690 pruebas | 149 en Contracts + 541 en API (+ 12 skipped en API) |
| **(4) Pass / Fail** | **100% PASS** | 0 fallos en Contracts y API |

---

## 4. Archivos Modificados / Creados

- `packages/contracts/src/rules.ts` (contratos `OrientationTemplate` y catálogo `CANONICAL_ORIENTATION_TEMPLATES`)
- `packages/contracts/src/rules.spec.ts` (5 pruebas unitarias de no patologización y plantillas)
- `apps/api/src/detection/dto/evaluation.dto.ts` (DTO `explainEvaluationDtoSchema`)
- `apps/api/src/detection/clinical-evaluation.service.ts` (método `generateExplanation`)
- `apps/api/src/detection/clinical-evaluation.controller.ts` (endpoint `POST /evaluations/explain`)
- `apps/api/test/orientation-explanation.api.spec.ts` (9 pruebas de integración HTTP end-to-end con CSRF, roles y validación)

---

## 5. Conclusión y Siguiente Tarea

La tarea **CM-RUL-005** concluye la lógica central del **Motor de Reglas Clínicas Backend** (PHQ-9, GAD-7, configuraciones por instrumento y explicaciones orientativas con plantillas versionadas).

Siguiente tarea a implementar:
**CM-RUL-006**: Tarea frontend ("Construir panel de instrumentos y reglas") $\rightarrow$ **Diferida a la fase final de frontend** según la instrucción explícita del usuario ("continuemos backend, frontend es último").

Siguiente tarea de backend prioritaria:
**CM-CRI-001: Versionar protocolo y contactos demo** (`RF-EMER-01`, `RF-EMER-02`, `RNF-PRI-08`, `DOC-22 §6`), dando inicio formal al **Sub-bloque C: Protocolo de Crisis y Seguridad Inmediata**.
