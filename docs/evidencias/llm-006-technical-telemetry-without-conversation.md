# Evidencia CM-LLM-006: Telemetría Técnica y Auditoría sin Almacenar Conversaciones

## 1. Identificación y Objetivos
- **ID de Tarea:** CM-LLM-006 (Bloque F7 — RAG y Seis Tareas del Copiloto).
- **Especificación S10:** *"Bloqueo temprano se registra sin FK inexistente; logs/DB no contienen entradas/salidas completas (CM-LLM-006)."*
- **Requisitos Trazables:**
  - `RF-LLM-09` (CA-01, CA-02): Registrar métricas técnicas de uso del LLM (tipo de tarea, estado, tiempo, filtros) sin almacenar contenido sensible; los administradores ven métricas agregadas, no conversaciones personales.
  - `RNF-LLM-10` (CA-01, CA-02): Trazabilidad técnica sin sobrecolección; logs sin API keys, datos personales ni puntajes individuales; análisis de tasa de fallos, bloqueos y latencia sin leer conversaciones privadas.
  - `HU-LLM-07` (CA-01): Registrar uso técnico al terminar o bloquear el flujo (tarea, estado, latencia, versión de prompt, filtros) sin guardar nombre, correo, puntajes ni texto libre.

---

## 2. Decisiones de Diseño e Implementación

### 2.1 Modelo Físico en Prisma (`CopilotAuditLog` -> `copilot_audit_logs`)
- Ubicación: `prisma/schema.prisma`.
- Campos persistidos:
  - `id`: Uuid
  - `taskCode`: `String` (`task_code`, varchar 100)
  - `outcome`: `String` (`SUCCESS`, `CRISIS`, `FALLBACK`, `DENIED`)
  - `filterResult`: `String` (`filter_result`, varchar 100)
  - `latencyMs`: `Int` (`latency_ms`)
  - `promptVersion`: `String?` (`prompt_version`, varchar 50, opcional ante bloqueo previo)
  - `modelId`: `String?` (`model_id`, varchar 100)
  - `reasonCode`: `String?` (`reason_code`, varchar 100)
  - `sourcesCount`: `Int` (`sources_count`)
  - `actionsCount`: `Int` (`actions_count`)
  - `actorId`: `String?` (`actor_id`, varchar 100) — **Sin FK a `User`** (garantía de resiliencia ante bloqueos tempranos y accesos anónimos).
  - `actorRole`: `String?` (`actor_role`, varchar 50)
  - `metadata`: `Json?` (metadatos técnicos complementarios)
  - `createdAt`: `DateTime` (`created_at`)
- **Prohibición a nivel de esquema:** El modelo carece por diseño de columnas `userQuery`, `input`, `output`, `content`, `fullText` o `response`, imposibilitando físicamente que la base de datos guarde conversaciones personales.

### 2.2 Guardrail de Privacidad en Memoria (`assertSafeCopilotTelemetry`)
- Ubicación: `packages/contracts/src/copilot.ts`.
- Valida en tiempo de ejecución cualquier carga útil antes de persistir o emitir logs. Lanza `CopilotTelemetryPrivacyViolationError` si detecta claves prohibidas:
  - Texto libre y conversacional: `userQuery`, `userInput`, `query`, `prompt`, `rawPrompt`, `output`, `response`, `content`, `fullText`, `conversation`.
  - PII y datos clínicos: `email`, `studentName`, `dni`, `phone`, `phq9`, `gad7`, `answers`, `scores`, `clinicalNotes`, `diagnosis`, `prescription`.

### 2.3 Resiliencia ante Bloqueo Temprano (S10)
- En intercepciones inmediatas (ej. señal crítica de autolesión, intento de prompt injection o código de tarea inválido), `handleTaskRequest` invoca `recordTelemetry` con `actorId: null` y `promptVersion: null`.
- No se produce fallo de clave foránea ni excepción en base de datos.

### 2.4 Agregación Analítica para Administradores (`getAggregatedMetrics` / `aggregateCopilotMetrics`)
- Endpoint: `GET /orientation/metrics` en `OrientationController`.
- Consolida:
  - `totalInteractions`
  - `averageLatencyMs`
  - `outcomeCounts` (`SUCCESS`, `CRISIS`, `FALLBACK`, `DENIED`)
  - `filterResultCounts`
  - `taskCodeCounts`
  - `fallbackRate`
  - `crisisInterceptionRate`
- Devuelve únicamente agregados numéricos; cero acceso a textos individuales o identidades de estudiantes.

---

## 3. Pruebas y Resultados de Verificación

```bash
# 1. Pruebas en apps/api/src/orientation/
$ pnpm --filter @campusmente/api test src/orientation/
Test Files  6 passed (6)
Tests       36 passed (36)
Duration    3.61s

# 2. Pruebas de mapeo físico en Prisma
$ pnpm --filter @campusmente/api test src/infrastructure/prisma/prisma-schema-mapping.spec.ts
Test Files  1 passed (1)
Tests       3 passed (3)
Duration    1.03s

# 3. Pruebas en packages/contracts
$ pnpm --filter @campusmente/contracts test src/copilot.spec.ts
Test Files  1 passed (1)
Tests       33 passed (33)
Duration    0.85s

# 4. Pruebas en apps/api/src/rag/
$ pnpm --filter @campusmente/api test src/rag/
Test Files  1 passed (1)
Tests       20 passed (20)
Duration    2.04s
```

- Total de pruebas en el módulo de orientación: **36 pruebas pasando**.
- Total acumulado del Bloque F7 en pruebas enfocadas: **92 pruebas pasando en ~3s**.
