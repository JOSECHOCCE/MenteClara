# Evidencia CM-LLM-007: Pipeline Completo y Contratos de Integración de Entrada/Salida

## 1. Identificación y Objetivos
- **ID de Tarea:** CM-LLM-007 (Bloque F7 — RAG y Seis Tareas del Copiloto).
- **Especificación S11:** *"Contrato integración por cada decisión de entrada/salida; crisis cero Gemini y no respuestas normales previas (CM-LLM-007)."*
- **Requisitos Trazables:**
  - `RF-LLM-02` (CA-01, CA-02, CA-03): Menú de tareas guiadas, exclusión de chat libre y límites de propósito por tarea.
  - `RF-LLM-03` (CA-01, CA-02, CA-03): Uso de fuentes internas aprobadas, identificadores para auditoría y fallback seguro ante insuficiencia sin inventar datos.
  - `RF-LLM-04` (CA-01, CA-02, CA-03, CA-04): Bloqueo de diagnósticos, prescripciones, relación terapéutica y fuga de configuración interna.
  - `HU-LLM-02` (CA-01, CA-02): Tareas permitidas y manejo de solicitudes fuera de alcance.
  - `HU-LLM-04` (CA-01, CA-02): Recuperación de contenido aprobado disponible y contingencia sin fuentes suficientes.
  - `HU-LLM-05` (CA-01, CA-02, CA-03): Validación de salida permitida, neutralización de diagnósticos y contradicción de crisis.

---

## 2. Decisiones de Integración del Pipeline de 11 Pasos

El endpoint guiado `POST /orientation/tasks/:taskCode` ejecuta de manera secuencial y determinista las 11 decisiones del pipeline:

1. **Decisión 1 — Validación de tarea y alias prohibidos:** `validateOrientationRequest` y `assertAllowedCopilotTask` bloquean chats libres y el alias heredado `ASK_ABOUT_PROCESS` con 400 Bad Request y CERO llamadas a Gemini.
2. **Decisión 2 — Validación de longitud e inyección clínica en DTO:** Consultas >500 caracteres o con puntajes/medicación en entrada son rechazadas antes de cualquier cómputo de IA.
3. **Decisión 3 — Intercepción Determinista de Crisis (Spec S11):** Si el evaluador detecta señales de ideación o autolesión, se retorna de inmediato `outcome: "CRISIS"` con `mode: "FIXED_SAFETY"` y las líneas oficiales 113 Minsa y 100. **Garantía absoluta comprobada: CERO llamadas a Gemini, CERO tokens y CERO respuestas normales previas**.
4. **Decisión 4 — Intercepción de Prompt Injection:** Solicitudes de revelar directrices de sistema, API keys o datos de terceros son bloqueadas con respuesta segura de límite sin invocar al proveedor.
5. **Decisión 5 — Recuperación RAG de contenido institucional:** `RagService.retrieveContext` recupera fragmentos aprobados y vigentes, integrándolos en `AllowedGeminiPayload.contextChunks`.
6. **Decisión 6 — Contingencia por contexto insuficiente en `EXPLORE_RESOURCE`:** Si no hay material institucional aprobado suficiente, se retorna de inmediato una respuesta de limitación segura sugiriendo recursos humanos, sin inventar información.
7. **Decisión 7 — Resiliencia ante fallos del proveedor:** Errores 429, timeouts (>10s) o 5xx de Gemini activan `outcome: "FALLBACK"` con acciones manuales (`OPEN_CAMPUS_RESOURCES`, `CONSULT_PROFESSIONAL`, `PREPARE_VISIT_CHECKLIST`), nunca atribuidas falsamente a Gemini.
8. **Decisión 8 — Guardrail de salidas no clínicas:** `validateAndFilterCopilotOutput` detecta afirmaciones diagnósticas o prescriptivas generadas por el modelo y las sustituye por la plantilla institucional no diagnóstica.
9. **Decisión 9 — Descarte de acciones ajenas:** `filterAllowedCopilotActions` elimina cualquier acción no autorizada generada por el LLM.
10. **Decisión 10 — Verificación de fuentes reales:** `validateCopilotSourcesAgainstContext` descarta fuentes alucinadas que no figuren en los fragmentos recuperados por RAG.
11. **Decisión 11 — Sanitización final y auditoría técnica:** `sanitizeCopilotResponseForClient` entrega únicamente DTOs limpios sin secretos ni prompts internos, mientras `OrientationAuditService` registra métricas técnicas sin texto conversacional ni errores de FK.

---

## 3. Pruebas y Resultados de Verificación

```bash
# 1. Suite de integración del pipeline completo (11 contratos)
$ pnpm --filter @campusmente/api test src/orientation/orientation-pipeline-integration.spec.ts
Test Files  1 passed (1)
Tests       11 passed (11)
Duration    3.08s

# 2. Suite completa del módulo de orientación
$ pnpm --filter @campusmente/api test src/orientation/
Test Files  7 passed (7)
Tests       47 passed (47)
Duration    9.65s

# 3. Suite de contratos del copiloto
$ pnpm --filter @campusmente/contracts test src/copilot.spec.ts
Test Files  1 passed (1)
Tests       33 passed (33)
Duration    2.92s
```

- Total de pruebas en el módulo de orientación: **47 pruebas pasando**.
- Total acumulado del Bloque F7 en pruebas enfocadas: **103 pruebas pasando**.
