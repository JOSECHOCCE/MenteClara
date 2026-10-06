# Evidencia CM-SEC-003: Normalizar validación, errores y límites de tamaño

| Campo               | Valor                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-SEC-003                                                                                                    |
| **Bloque**          | F1 — Identidad, Consentimientos y Seguridad Transversal                                                       |
| **Fecha**           | 2026-10-06                                                                                                    |
| **Estado**          | VERIFICADO                                                                                                    |
| **Criterios Clave** | Validación DTO estricta (forbidNonWhitelisted), redacción de errores sin stacks/SQL, límites de payload (100KB) |

---

## 1. Contexto y Objetivos

En consonancia con **RNF-SEC-07** (Validación rigurosa de entradas), **RNF-SEC-10** (Manejo seguro de errores y redacción de información sensible), **RNF-PERF-09** (Límites de tamaño para mitigar DoS y costos LLM) y el documento normativo de decisiones consolidadas **DOC-22 (Sección 3)**:

1. **DTO cerrado y denegación de campos desconocidos:** Toda mutación o consulta tipada valida entradas bajo una estricta lista blanca (`forbidNonWhitelisted`). Cualquier atributo inyectado o desconocido es rechazado inmediatamente con código HTTP 400 y código canónico `VALIDATION_ERROR`, sin exponer en la respuesta los valores enviados por el usuario.
2. **Sanitización y mitigación XSS/CSV:** Sanitización de textos para neutralizar secuencias `<script>` o pseudo-protocolos `javascript:`, así como neutralización de inyección de fórmulas (`=`, `+`, `-`, `@`, `\t`, `\r`) en exportaciones tabulares.
3. **Bloqueo explícito de cargas de archivos:** En concordancia con **RNF-SEC-07/CA-04**, las solicitudes con `Content-Type: multipart/form-data` o tipos binarios no autorizados son rechazadas de raíz con HTTP 415 y código `FILE_UPLOAD_BLOCKED`.
4. **Formato canónico de error y redacción estricta:**
   - Estructura uniforme `{ error: { code, message, requestId, fieldErrors? } }`.
   - **Cero fugas de stack traces:** Ni en desarrollo ni en pruebas o producción se exponen trazas internas al cliente.
   - **Cero fugas de SQL o infraestructura:** Los fallos de base de datos (Prisma) como P2002 (violación de clave única) devuelven HTTP 409 `CONFLICT` con mensaje genérico y redactado; fallos de conexión devuelven HTTP 503 `SERVICE_UNAVAILABLE`.
   - **Cero fugas de prompts de IA o credenciales:** Los errores derivados de llamadas al copiloto LLM (Gemini) se capturan y degradan a HTTP 503 `SERVICE_UNAVAILABLE` sin filtrar prompts de sistema, API keys ni URLs internas.
   - **Trazabilidad protegida:** Registro de incidentes en el Logger protegido del servidor aplicando `redactSensitiveData()`.

---

## 2. Componentes Implementados

### 2.1 Contratos de Dominio Puro (`packages/contracts/src/index.ts`)

- **`ApiErrorCode`**: Catálogo canónico (`VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `REVISION_CONFLICT`, `GONE`, `PAYLOAD_TOO_LARGE`, `UNPROCESSABLE_ENTITY`, `CRISIS_ROUTED`, `RATE_LIMIT_EXCEEDED`, `INTERNAL_ERROR`, `SERVICE_UNAVAILABLE`, `FILE_UPLOAD_BLOCKED`).
- **`getHttpCodeForError()`**: Mapeo estricto a códigos de estado HTTP según DOC-22.
- **`createApiErrorPayload()` & `isApiErrorPayload()`**: Constructor y type-guard de respuestas canónicas.
- **`SECURITY_LIMITS`**:
  - `MAX_JSON_BODY_BYTES`: 102400 (100 KB).
  - `MAX_FREE_TEXT_LENGTH`: 2000 caracteres (DOC-22 fila 58).
  - `MAX_LLM_INPUT_LENGTH`: 4000 caracteres (RNF-PERF-09).
  - `MAX_BATCH_ITEMS`: 50.
  - `DEFAULT_PAGE_SIZE`: 20 / `MAX_PAGE_SIZE`: 100.
- **`sanitizeUserText()`**: Neutraliza etiquetas de scripts y escapa entidades HTML peligrosas.
- **`sanitizeCsvCell()`**: Antepone apóstrofe `'` a celdas que inician con operadores de fórmulas.
- **`redactSensitiveData()`**: Redacta URLs de bases de datos, contraseñas, bearer tokens y API keys (AIza...).
- **`isPayloadWithinLimit()`**: Validador booleano de tamaños de payload.

### 2.2 Validación Basada en Esquemas (`apps/api/src/common/validation/`)

- **`ZodValidationPipe`**: Pipe de NestJS que aplica `.strict()` sobre los esquemas de objeto para forzar lista blanca (`forbidNonWhitelisted`). Mapea errores a `fieldErrors` con códigos estandarizados (`FIELD_FORBIDDEN`, `TOO_BIG`, `TOO_SMALL`, `INVALID_TYPE`) sin filtrar los valores recibidos. Opcionalmente sanitiza cadenas.
- **`BlockFileUploadsGuard`**: Guardia global de seguridad que intercepta peticiones `multipart/form-data` o `application/octet-stream` rechazándolas con HTTP 415 `FILE_UPLOAD_BLOCKED` (RNF-SEC-07/CA-04).

### 2.3 Filtro Global de Excepciones (`apps/api/src/common/filters/`)

- **`GlobalExceptionFilter`**: Filtro `@Catch()` global registrado en `AppModule`.
  - Captura `HttpException`, errores de Prisma, errores de proveedores externos (Gemini) y errores generales.
  - Asigna o propaga cabecera `X-Request-Id` sincronizada con `error.requestId`.
  - Redacta detalles técnicos antes de emitir logs en consola del servidor.
  - Formatea todas las respuestas al esquema canónico `ApiErrorPayload` garantizando cero exposición de stack traces.

### 2.4 Límites en Servidor HTTP (`apps/api/src/main.ts`)

- Configuración de `express.json({ limit: "100kb" })` y `express.urlencoded({ limit: "100kb", extended: true })`.

---

## 3. Pruebas y Evidencia de Ejecución

### 3.1 Pruebas de Contratos (`packages/contracts/src/index.spec.ts`)

```
✓ Normalización de Validación, Errores y Límites (CM-SEC-003) (8 tests)
  ✓ debe contener el catálogo de códigos de error canónicos de la API
  ✓ debe mapear correctamente códigos de error canónicos a estados HTTP
  ✓ debe construir y verificar la estructura canónica de ApiErrorPayload
  ✓ debe definir los límites de seguridad y rendimiento del sistema (SECURITY_LIMITS)
  ✓ debe sanitizar texto de usuario neutralizando scripts y etiquetas HTML (RNF-SEC-07/CA-02)
  ✓ debe neutralizar fórmulas maliciosas en celdas de exportación CSV (DOC-22 fila 59)
  ✓ debe redactar datos sensibles, contraseñas, API keys y credenciales de DB (RNF-SEC-10)
  ✓ debe verificar si el tamaño de payload se encuentra dentro del límite autorizado
```

### 3.2 Pruebas Unitarias de Backend (`apps/api/src/common/`)

```
✓ src/common/validation/zod-validation.pipe.spec.ts (5 tests)
  ✓ debe aceptar un payload válido que cumple el esquema
  ✓ debe rechazar terminantemente campos desconocidos no permitidos en lista blanca (forbidNonWhitelisted)
  ✓ debe rechazar valores fuera de los rangos permitidos (RNF-SEC-07/CA-01)
  ✓ debe rechazar textos libres que excedan el límite de caracteres (RNF-PERF-09)
  ✓ debe sanitizar strings automáticamente neutralizando secuencias peligrosas

✓ src/common/validation/file-upload.guard.spec.ts (4 tests)
  ✓ debe permitir peticiones con content-type application/json
  ✓ debe permitir peticiones sin content-type (ej. GET simples)
  ✓ debe bloquear terminantemente peticiones multipart/form-data (RNF-SEC-07/CA-04)
  ✓ debe bloquear intentos con application/octet-stream o tipos binarios no autorizados

✓ src/common/filters/global-exception.filter.spec.ts (6 tests)
  ✓ debe formatear BadRequestException en la estructura canónica ApiErrorPayload
  ✓ debe preservar el X-Request-Id enviado en los encabezados del cliente
  ✓ debe mapear PayloadTooLarge (413) al código canónico PAYLOAD_TOO_LARGE (RNF-PERF-09)
  ✓ debe redactar completamente errores de base de datos sin exponer SQL ni credenciales (RNF-SEC-10/CA-01)
  ✓ debe redactar completamente fallos de proveedores LLM (Gemini) sin exponer prompts ni API keys (RNF-SEC-10/CA-02)
  ✓ debe manejar errores no controlados (500) con mensaje genérico y cero stack traces
```

### 3.3 Pruebas de Integración HTTP / Supertest (`apps/api/test/validation-errors-limits.api.spec.ts`)

```
✓ test/validation-errors-limits.api.spec.ts (10 tests)
  ✓ Validación de DTOs con Lista Blanca Estricta (RNF-SEC-07/CA-01)
    ✓ debe procesar exitosamente un payload válido que cumple los contratos
    ✓ debe rechazar campos desconocidos no autorizados en lista blanca devolviendo 400 (forbidNonWhitelisted)
    ✓ debe rechazar valores fuera de los rangos permitidos (RNF-SEC-07/CA-01)
    ✓ debe sanitizar automáticamente cadenas con scripts para neutralizar XSS (RNF-SEC-07/CA-02)
  ✓ Bloqueo de Cargas de Archivos (RNF-SEC-07/CA-04)
    ✓ debe bloquear con 415 FILE_UPLOAD_BLOCKED cualquier solicitud multipart/form-data
  ✓ Redacción Estricta de Errores de Base de Datos y Proveedores Externos (RNF-SEC-10)
    ✓ debe capturar fallo de base de datos P2002 devolviendo 409 CONFLICT sin filtrar SQL ni tablas (RNF-SEC-10/CA-01)
    ✓ debe capturar fallo de Gemini devolviendo 503 SERVICE_UNAVAILABLE sin filtrar prompts ni API keys (RNF-SEC-10/CA-02)
    ✓ debe manejar excepciones no controladas con 500 INTERNAL_ERROR genérico y cero stack traces (RNF-SEC-10/CA-03)
  ✓ Límites de Payload y Prevención DoS (RNF-PERF-09)
    ✓ debe rechazar solicitudes sobredimensionadas con 413 PAYLOAD_TOO_LARGE
    ✓ debe responder con cabecera X-Request-Id y sincronizarla con el cuerpo de error
```

---

## 4. Conteo de Pruebas Automatizadas

| Suite de Pruebas                     | Antes de CM-SEC-003 | Nuevas en CM-SEC-003 | Total Después |
| :----------------------------------- | :-----------------: | :------------------: | :-----------: |
| `@campusmente/contracts`             |         21          |          +8          |      29       |
| `@campusmente/config`                |         24          |          0           |      24       |
| `@campusmente/ui`                    |         37          |          0           |      37       |
| `@campusmente/api` (Unitarias)       |         33          |         +15          |      48       |
| `@campusmente/api` (Integración/API) |         31          |         +10          |      41       |
| **TOTAL**                            |       **146**       |       **+33**        |    **179**    |

**Resultado de ejecución:** 100% PASS (0 fallos).
