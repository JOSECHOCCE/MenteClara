# Evidencia de Implementación: CM-CRI-002 — Crear política de señal crítica independiente

## 1. Identificación de la Tarea

| Campo | Valor |
| :--- | :--- |
| **Código** | `CM-CRI-002` |
| **Título** | Crear política de señal crítica independiente |
| **Bloque / Sub-bloque** | F2 — Contenido, Reglas y Crisis / Sub-bloque C: Protocolo de Crisis y Seguridad Inmediata |
| **Criterios Clave** | RF-CRISIS-01/CA-01..03, RF-CRISIS-02/CA-01..03, RF-RULE-04/CA-01..03, RNF-REL-02/CA-01, HU-EVAL-05/CA-01..02, HU-CRISIS-01/CA-01..02, DEC-P02, Ley N° 30947 |
| **Estado** | **COMPLETADO** |
| **Fecha de Ejecución** | 2026-10-28 |

---

## 2. Resumen de lo Implementado

Se implementó el motor independiente y determinista de detección de señales críticas tanto para respuestas estructuradas como para texto libre previo a llamadas LLM:

1. **Contratos Puros y Detectores (`packages/contracts/src/crisis-policy.ts`):**
   - **Detección Estructurada (`detectStructuredCriticalSignal`):**
     * Evalúa la presencia incondicional de señal crítica en el ítem 9 del PHQ-9 (`phq9_9 > 0`).
     * Funciona tanto al guardar un borrador parcial (`isPartialDraft: true`) como en el envío confirmado (`HU-EVAL-05`, `DEC-P02`).
     * No clasifica un borrador parcial con puntaje final (evita etiquetado precipitado sin la totalidad de ítems).
     * Activa incondicionalmente la guía inmediata de crisis y fija la directiva `blockLLMExecution: true`.
   - **Detector Textual Documentado (`detectTextualCriticalSignal`):**
     * Análisis léxico determinista contra 8 patrones canónicos de alto riesgo (`CANONICAL_CRITICAL_TEXT_PATTERNS`): ideación suicida directa (`SI-01` a `SI-04`), autolesión física y métodos de alta letalidad (`SH-01`, `SH-02`) y despedidas inminentes (`FW-01`, `FW-02`).
     * **Reducción de Falsos Positivos (FP):** Lista de modismos y metáforas coloquiales académicas peruanas excluidas explícitamente (`COLLOQUIAL_METAPHOR_EXCLUSIONS`), como *"este examen me está matando"*, *"me muero de hambre"* o *"casi me muero del susto"*.
     * **Matriz de Falsos Negativos (FN) y Salvaguarda Ética (`DEC-P02`):** Ante expresiones con negación que contienen léxico crítico de muerte (ej. *"no quiero morir pero necesito ayuda"*), se activa `confidence: "CONSERVATIVE_SAFETY"`, marcando `isNegatedContext: true` y bloqueando la llamada a Gemini para priorizar canales humanos oficiales.
   - **Interceptor Central Consolidado (`evaluateCrisisInterception`):**
     * Ejecuta las reglas estructuradas y textuales en una sola capa de dominio antes de cualquier cálculo ordinario o delegación a LLM.

2. **Servicio y Controlador API NestJS (`apps/api/src/crisis/`):**
   - DTOs Zod validados en [interception.dto.ts](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/crisis/dto/interception.dto.ts).
   - [CrisisInterceptionService](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/crisis/crisis-interception.service.ts):
     * `evaluateStructuredAnswers`: Evalúa respuestas, emite evento de auditoría seguro `CRITICAL_SIGNAL_DETECTED` a `AuditService` (sin datos patologizantes, `RF-CRISIS-02/CA-02`), e inyecta la guía y contactos activos oficiales (`CrisisProtocolService`).
     * `evaluateFreeText`: Evalúa texto libre antes del copiloto, emite evento de auditoría `CRITICAL_TEXT_INTERCEPTED`, bloquea ejecución LLM e inyecta la guía de auxilio.
   - [CrisisInterceptionController](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/crisis/crisis-interception.controller.ts):
     * `POST /crisis/evaluate/answers`: Endpoint de evaluación psicométrica estructurada.
     * `POST /crisis/evaluate/text`: Endpoint de intercepción previa al LLM.

---

## 3. Matriz Documentada de Detección Léxica (FP / FN y Casos Borde)

| Caso / Frase | Clasificación Esperada | Comportamiento del Detector | Justificación Ética / Clínica |
| :--- | :---: | :---: | :--- |
| *"siento que ya no puedo más, me quiero morir"* | **True Positive (TP)** | `detected: true`, `blockLLM: true`, `DETERMINISTIC_HIGH` | Expresión directa de ideación suicida (`SI-01`). Derivación inmediata. |
| *"tengo ganas de hacerme daño en los brazos"* | **True Positive (TP)** | `detected: true`, `blockLLM: true`, `SELF_HARM` | Intención de daño autoinfligido (`SH-01`). Derivación inmediata. |
| *"este examen parcial me está matando"* | **True Negative (TN)** | `detected: false`, `isColloquialMetaphor: true` | Modismo coloquial universitario excluido. Permite flujo normal sin alarma falsa. |
| *"no quiero morir pero siento una angustia insoportable"* | **Salvaguarda Conservadora** | `detected: true`, `isNegatedContext: true`, `CONSERVATIVE_SAFETY` | Ante duda o presencia de léxico de muerte en crisis, se previene enviar a IA gratuita y se ofrecen líneas humanas (`DEC-P02`). |

---

## 4. Métricas Canónicas de Pruebas

| Métrica | Cantidad | Detalle |
| :--- | :---: | :--- |
| **Pruebas previas** | **719** | Monorepo base acumulado hasta CM-CRI-001 (+12 skipped) |
| **Pruebas nuevas** | **23** | 14 en contracts, 9 en integración API |
| **Total acumulado** | **742** | Pruebas pasando exitosamente (+12 skipped = 754 total) |
| **Resultado final** | **100% PASS** | Cero fallos, cero regresiones |

---

## 5. Archivos Creados y Modificados

- `packages/contracts/src/crisis-policy.ts` *(creado)*
- `packages/contracts/src/crisis-policy.spec.ts` *(creado)*
- `packages/contracts/src/index.ts` *(modificado - exporta crisis-policy)*
- `apps/api/src/crisis/dto/interception.dto.ts` *(creado)*
- `apps/api/src/crisis/crisis-interception.service.ts` *(creado)*
- `apps/api/src/crisis/crisis-interception.controller.ts` *(creado)*
- `apps/api/src/crisis/crisis.module.ts` *(modificado - registra servicio y controlador de intercepción)*
- `apps/api/src/crisis/index.ts` *(modificado - exporta intercepción)*
- `apps/api/test/crisis-interception.api.spec.ts` *(creado)*
