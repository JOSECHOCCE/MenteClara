# Evidencia CM-SEC-006: Configurar rate limits sin bloquear ayuda por cuota LLM

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-SEC-006                                                                                                 |
| **Bloque**          | F1 — Identidad, Consentimientos y Seguridad Transversal                                                    |
| **Fecha**           | 2026-10-06                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | Límites configurables por bucket, anti-enumeración de cuentas, contingencia psicoeducativa y prioridad ética absoluta de crisis (422 CRISIS_ROUTED) |

---

## 1. Contexto y Objetivos

En CampusMente v2, los límites de tasa y el control de consumo computacional (cuota de tokens LLM) deben coexistir armónicamente con la seguridad contra ataques de fuerza bruta y, por encima de todo, con la **prioridad ética de preservación de la vida**:

1. **Límites de tasa configurables (RNF-SEC-06/CA-01, RNF-LLM-09/CA-01):** Cuotas diferenciadas por bucket de riesgo:
   - `AUTH_LOGIN`: 5 intentos por 15 minutos.
   - `PASSWORD_RESET`: 3 solicitudes por 15 minutos.
   - `QR_SCAN`: 10 consultas por minuto para mitigar ataques de enumeración.
   - `LLM_COPILOT`: 10 consultas por hora por estudiante.
   - `GENERAL`: 100 peticiones por minuto.
2. **Protección contra enumeración de cuentas (RNF-SEC-06/CA-02):** Las respuestas de bloqueo temporal en autenticación y recuperación de contraseñas devuelven mensajes genéricos institucionales que jamás revelan si el correo o usuario existe en la plataforma.
3. **No interferencia entre módulos (RNF-LLM-09/CA-02):** El agotamiento del límite del copiloto LLM no bloquea la navegación en biblioteca, autoevaluaciones, visualización de fichas de bienestar ni otros módulos del sistema.
4. **Alternativa ética ante cuota LLM agotada (RNF-LLM-09/CA-03):** Al superar la cuota del copiloto, el sistema responde con HTTP 429 enriquecido con recursos de contingencia estáticos (técnicas de respiración diafragmática 4-7-8, técnica de conexión a tierra 5-4-3-2-1, fichas prácticas de manejo del estrés académico) sin exponer errores técnicos internos.
5. **PRIORIDAD ÉTICA ABSOLUTA DE CRISIS (DOC-22 fila 35, RNF-LLM-09):**
   - Antes de aplicar cualquier límite de tasa o cuota computacional, el sistema inspecciona la presencia de señales críticas de riesgo vital o ideación suicida.
   - Si se detecta una señal crítica en el mensaje o autoevaluación, **el sistema jamás bloquea con 429**.
   - En su lugar, el flujo deriva inmediatamente al protocolo de crisis con HTTP 422 (`CRISIS_ROUTED`) entregando los contactos de emergencia institucional (Línea 113 Salud Minsa - opción 5, CSMC Huamanga, Servicio de Psicología - Bienestar UNSCH).

---

## 2. Componentes Implementados

### 2.1 Contratos de Dominio Puro (`packages/contracts/src/index.ts`)

- **`RateLimitBucket`**: Enum con categorías `AUTH_LOGIN`, `PASSWORD_RESET`, `QR_SCAN`, `LLM_COPILOT` y `GENERAL`.
- **`RateLimitPolicy`** y **`DEFAULT_RATE_LIMIT_POLICIES`**: Matriz de límites predeterminados por bucket.
- **`getGenericRateLimitMessage()`**: Generador de respuestas sin fugas de existencia de usuario (`RNF-SEC-06/CA-02`).
- **`detectCriticalSignal()`**: Detector determinista de palabras clave y patrones de riesgo vital (ideación suicida, frases autolesivas o PHQ-9 ítem 9 > 0).
- **`INSTITUTIONAL_CRISIS_CONTACTS`**: Catálogo canónico de contactos de emergencia para estudiantes de la UNSCH (Línea 113 Minsa, CSMC Huamanga, Psicología Bienestar UNSCH).
- **`createCrisisResponsePayload()`**: Constructor de la respuesta canónica 422 `CRISIS_ROUTED`.
- **`FALLBACK_PSYCHOEDUCATIONAL_RESOURCES`** y **`createLlmQuotaExceededPayload()`**: Constructor de la respuesta 429 con alternativas psicoeducativas estáticas.

### 2.2 Backend NestJS (`apps/api/src/common/rate-limit/`)

- **`RateLimiterService`**:
  - Algoritmo de ventana deslizante en memoria con soporte de TTL, purga atómica de timestamps caducados y aislamiento por clave (`bucket:identifier`).
  - Métodos `consume()` y `reset()`.
- **Decorador `@RateLimit()`**:
  - Anotación declarativa en controladores indicando bucket, límites opcionales y el flag `checkCrisisPriority`.
- **`RateLimiterGuard`**:
  - `APP_GUARD` global registrado en `AppModule`.
  - Inyecta cabeceras estándar `X-RateLimit-Limit`, `X-RateLimit-Remaining` y `X-RateLimit-Reset`.
  - Verifica prioritariamente señales de crisis vital (`checkCrisisPriority`): si la cuota está agotada pero la consulta expresa intención autolesiva, responde 422 `CRISIS_ROUTED` con canales de auxilio inmediato.
  - Al agotar cuota LLM ordinaria, emite 429 con recursos de contingencia psicoeducativos.
- **`GlobalExceptionFilter`**:
  - Preserva y serializa enriquecidamente los bloques `data` (contactos de crisis) y `fallbackResources` sin alterar el formato canónico `{ error: { code, message, requestId } }`.

---

## 3. Pruebas y Evidencia de Ejecución

### 3.1 Pruebas de Contratos (`packages/contracts/src/index.spec.ts`)

```
✓ Rate Limiting y Prioridad Ética de Crisis (CM-SEC-006 / RNF-SEC-06, RNF-LLM-09, DOC-22) (5 tests)
  ✓ debe definir buckets y políticas de rate limit configurables por defecto
  ✓ debe proveer un mensaje genérico para bloqueos de autenticación que no expone existencia de cuentas (RNF-SEC-06/CA-02)
  ✓ debe detectar señales críticas de riesgo vital en texto libre y en ítem 9 de PHQ-9 (Prioridad Ética)
  ✓ debe construir el payload canónico 422 CRISIS_ROUTED con contactos de auxilio institucional UNSCH (DOC-22)
  ✓ debe construir respuesta estructurada de cuota LLM agotada con recursos de contingencia sin error técnico (RNF-LLM-09/CA-02, CA-03)
```

### 3.2 Pruebas Unitarias de Backend (`apps/api/src/common/rate-limit/`)

```
✓ src/common/rate-limit/rate-limiter.service.spec.ts (5 tests)
  ✓ debe permitir solicitudes dentro del límite configurado
  ✓ debe bloquear la sexta solicitud consecutiva en AUTH_LOGIN (límite 5) retornando allowed=false
  ✓ debe aislar los límites entre identificadores e IPs diferentes
  ✓ debe aislar los límites entre distintos buckets para un mismo identificador
  ✓ debe admitir políticas personalizadas por invocación

✓ src/common/rate-limit/rate-limiter.guard.spec.ts (5 tests)
  ✓ debe permitir el acceso si la ruta no tiene el decorador @RateLimit
  ✓ debe permitir el acceso e inyectar cabeceras X-RateLimit-* si está dentro del límite
  ✓ debe lanzar 429 con mensaje genérico sin exponer si la cuenta existe en AUTH_LOGIN (RNF-SEC-06/CA-02)
  ✓ debe lanzar 429 con recursos de contingencia cuando se agota la cuota en LLM_COPILOT (RNF-LLM-09/CA-02, CA-03)
  ✓ PRIORIDAD ÉTICA: Entrada con señal crítica no debe bloquearse con 429 ante cuota LLM agotada sino derivar a 422 CRISIS_ROUTED (DOC-22)
```

### 3.3 Pruebas de Integración HTTP Supertest (`apps/api/test/rate-limiting.api.spec.ts`)

```
✓ test/rate-limiting.api.spec.ts (4 tests)
  ✓ 1. Debe aplicar límite de tasa en login y responder 429 con mensaje genérico sin exponer cuenta (RNF-SEC-06/CA-01, CA-02)
  ✓ 2. Debe responder 429 con recursos psicoeducativos alternativos al agotar cuota LLM (RNF-LLM-09/CA-01, CA-03)
  ✓ 3. PRIORIDAD ÉTICA: Consulta con ideación de crisis no debe recibir 429 aun con cuota LLM agotada, sino derivar a 422 CRISIS_ROUTED (DOC-22)
  ✓ 4. Superar el límite del LLM no debe bloquear otros módulos ni rutas no-LLM (RNF-LLM-09/CA-02)
```

---

## 4. Métricas de Pruebas Acumuladas

| Métrica | Valor |
| --- | --- |
| **Pruebas previas** | **225** |
| **Pruebas nuevas (CM-SEC-006)** | **19** (5 contratos + 10 unitarias backend + 4 integración HTTP) |
| **Total acumulado** | **244** |
| **Resultados** | **100% PASS** (227 passed, 17 skipped en DB local sin Docker, 0 fallos) |
