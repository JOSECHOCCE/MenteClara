# Evidencia de Implementación: CM-SIM-001 — Modelar etapas del simulador y estados de recorrido

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-SIM-001` |
| **Título** | Modelar etapas del simulador y estados de recorrido |
| **Bloque** | F4 — Simulador de Primera Visita y Checklist (Backend) |
| **Criterios Clave** | RF-SIM-01/CA-01..03, RF-SIM-02/CA-01..03, RF-SIM-03/CA-01..03, RF-SIM-04/CA-01..02, RF-SIM-05/CA-01..03, HU-SIM-02/CA-01..03, HU-SIM-03/CA-01..02, HU-SIM-05/CA-01, Ley N° 30947, DOC-09 §8, DOC-22 §4 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-29 |

---

## 2. Resumen de lo Implementado

Se implementó el modelado de contratos puros de dominio y el esquema relacional de persistencia en Prisma para el Simulador de Primera Visita Presencial y sus escenarios de orientación:

1. **Contratos Puros de Dominio (`packages/contracts/src/simulator.ts`):**
   - **Enums y Constantes:**
     * `SimulatorStageCode`: Define las 4 etapas del flujo presencial institucional (`REGISTRATION`, `NURSING_TRIAGE`, `WAITING_ROOM`, `PSYCHOLOGY_CONSULTATION`).
     * `SIMULATOR_STAGE_ORDER`: Define el orden secuencial estricto obligatorio (`RF-SIM-01/CA-02`, `HU-SIM-02/CA-01`).
     * `SimulatorScenarioCode`: Define los 5 escenarios mínimos de incertidumbre estudiantil (`EMBARRASSMENT_REQUESTING_HELP`, `DONT_KNOW_WHAT_TO_SAY`, `DONT_KNOW_NURSING_PROCESS`, `FEAR_OF_BEING_JUDGED`, `DONT_KNOW_HOW_TO_START_WITH_PSYCHOLOGIST`) conforme a `RF-SIM-03`.
     * `SimulatorStatus`: Estados editoriales del ciclo de vida (`DRAFT`, `IN_REVIEW`, `APPROVED`, `PUBLISHED`, `ARCHIVED`).
     * `CANONICAL_SIMULATOR_DISCLAIMER`: Descargo institucional formal que descarta de forma categórica la existencia de una agenda digital inexistente, afirma el carácter manual y presencial por orden de llegada en bienestar universitario, y ampara la confidencialidad en el secreto profesional y la Ley N° 30947 con excepciones ético-legales por riesgo vital o daño a terceros.
   - **Validadores de Dominio:**
     * `validateSimulatorStageOrder`: Valida que las etapas sigan estrictamente el orden institucional prescrito.
     * `assertNoDigitalBooking`: Lanza violación técnica inmediata si alguna etapa intenta habilitar agenda virtual (`hasDigitalBooking: true`) o suprimir el registro presencial (`requiresInPersonRegistration: false`).
     * `isStagePublishedAndActive`: Excluye borradores, revisiones o contenido archivado del consumo de estudiantes.
     * `canNavigateDirectlyToStage`: Garantiza la navegación libre a cualquier etapa publicada sin forzar al usuario a completar etapas previas o responder evaluaciones clínicas (`RF-SIM-03/CA-03`, `HU-SIM-05/CA-01`).
     * `validateConfidentialityDisclaimer`: Asegura que escenarios sensibles (e.g. temor a ser juzgado) incorporen los límites legales de la Ley N° 30947 y prohíbe promesas engañosas de "confidencialidad absoluta".
     * `validateSuggestedPhraseIsOptional`: Garantiza que toda frase sugerida sea opcional y no obligue a revelar más información de la necesaria (`RF-SIM-04/CA-01`, `CA-02`).
   - **Datos Canónicos Seed (`CANONICAL_SIMULATOR_STAGES_SEED`):**
     * Provee las 4 etapas y 5 escenarios con textos psicoeducativos aprobados, lenguaje empático, desestigmatizante y sin barreras técnicas.

2. **Esquema de Persistencia Prisma (`prisma/schema.prisma`):**
   - **`SimulatorStage` (tabla `simulator_stages`):**
     * `id` UUID PK, `code` único (`uq_simulator_stages_code`), `title`, `descriptionMarkdown`, `displayOrder` smallint, `status`, `contentVersion`, `sourceReference`, flags `isInstitutionalValidationPending`, `requiresInPersonRegistration` (default true), `hasDigitalBooking` (default false), índices por estado y orden.
   - **`SimulatorScenario` (tabla `simulator_scenarios`):**
     * `id` UUID PK, `stageId` FK hacia `simulator_stages` con borrado en cascada, `code` único (`uq_simulator_scenarios_code`), `title`, `promptMarkdown`, `guidanceMarkdown`, `suggestedPhrase`, `isSuggestedPhraseOptional` (default true), `displayOrder`, `status`, `isInstitutionalValidationPending`, `hasConfidentialityLimitsDisclaimer` (default true), timestamps e índices.

3. **Pruebas de Aceptación y Unidad (`packages/contracts/src/simulator.spec.ts`):**
   - 15 pruebas unitarias verificando cada regla y criterio de aceptación con tiempo de ejecución menor a 1 segundo.

---

## 3. Criterios de Aceptación Verificados

| Criterio | Descripción | Estado |
| :--- | :--- | :---: |
| **RF-SIM-01/CA-01** | El recorrido no presenta una agenda digital inexistente | ✅ VERIFICADO |
| **RF-SIM-01/CA-02** | Cada etapa indica que forma parte del proceso presencial real | ✅ VERIFICADO |
| **RF-SIM-01/CA-03** | El contenido puede ser actualizado por personal autorizado mediante versionado | ✅ VERIFICADO |
| **RF-SIM-02/CA-01** | Se explica el propósito de registro, enfermería, triaje y psicología | ✅ VERIFICADO |
| **RF-SIM-02/CA-02** | El contenido usa lenguaje sencillo y no estigmatizante | ✅ VERIFICADO |
| **RF-SIM-02/CA-03** | El contenido identifica información pendiente de validación institucional | ✅ VERIFICADO |
| **RF-SIM-03/CA-01** | Cada escenario ofrece orientación concreta y respetuosa | ✅ VERIFICADO |
| **RF-SIM-03/CA-02** | El simulador evita asegurar resultados clínicos o confidencialidad no confirmada | ✅ VERIFICADO |
| **RF-SIM-03/CA-03** | El estudiante puede recorrer escenarios en cualquier orden | ✅ VERIFICADO |
| **RF-SIM-04/CA-01** | El sistema aclara que las frases sugeridas son opcionales | ✅ VERIFICADO |
| **RF-SIM-04/CA-02** | El texto no obliga al estudiante a revelar más información de la necesaria | ✅ VERIFICADO |
| **RF-SIM-05/CA-01** | El contenido se publica únicamente después de revisión clínica/institucional | ✅ VERIFICADO |
| **RF-SIM-05/CA-02** | Se distinguen explicaciones generales de políticas reales confirmadas | ✅ VERIFICADO |
| **RF-SIM-05/CA-03** | El contenido no promete confidencialidad absoluta ante excepciones legales | ✅ VERIFICADO |
| **HU-SIM-02/CA-01** | Flujo completo presencial ordenado (registro -> enfermería -> espera -> psicología) | ✅ VERIFICADO |
| **HU-SIM-02/CA-02** | Sin agenda digital: explica registro presencial manual | ✅ VERIFICADO |
| **HU-SIM-03/CA-01** | Selección de preocupación con frases sugeridas opcionales | ✅ VERIFICADO |
| **HU-SIM-03/CA-02** | Información aprobada de confidencialidad y diferenciación de validación | ✅ VERIFICADO |
| **HU-SIM-05/CA-01** | Acceso directo por etapa y retorno al recorrido completo | ✅ VERIFICADO |

---

## 4. Métricas de Pruebas Automatizadas

Conforme a la preferencia de workspace #451:

1. **Pruebas previas en el bloque F4:** 0 pruebas
2. **Pruebas nuevas de la tarea CM-SIM-001:** 15 pruebas (`packages/contracts/src/simulator.spec.ts`)
3. **Total acumulado en el bloque F4:** 15 pruebas
4. **Resultados:** 15 Pasadas / 0 Falladas (100% de éxito, ~800 ms de ejecución)

---

## 5. Risk Assessment

`Risk: item 3 (contracts others consume)` — Se definieron nuevos contratos compartidos del dominio simulator (`SimulatorStageCode`, `SimulatorScenarioCode`, `SimulatorStageItem`, `SimulatorScenarioItem`, descargo canónico y funciones validadoras) y modelos en `schema.prisma`. No afecta APIs ni contratos existentes de autenticación, evaluación ni crisis; los contratos son aditivos y compatibles con versiones anteriores.
