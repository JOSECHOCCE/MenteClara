# Evidencia CM-SEC-005: Implementar idempotencia transaccional

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-SEC-005                                                                                                 |
| **Bloque**          | F1 — Identidad, Consentimientos y Seguridad Transversal                                                    |
| **Fecha**           | 2026-10-06                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | Clave por actor/operación, hashing SHA-256 de payload, conflicto 409, TTL 24h, revalidación clínica previa a replay |

---

## 1. Contexto y Objetivos

En operaciones sensibles de salud mental universitaria (envío de evaluaciones PHQ-9/GAD-7, emisión y consulta de pases QR, publicación de contenidos), los reintentos de red o clics repetidos de estudiantes y profesionales pueden provocar estados inconsistentes o duplicación de registros clínicos:

1. **Idempotencia transaccional (RNF-REL-05, RNF-REL-06, DOC-22):** Operaciones críticas deben aceptar la cabecera estándar `Idempotency-Key` para garantizar que un reintento no duplique efectos secundarios en base de datos.
2. **Aislamiento por actor y operación (Anti-IDOR):** La clave está acotada estrictamente por `(actorId, operation, keyHash)`, impidiendo que un estudiante interfiera o colisione con las operaciones de otro estudiante.
3. **Detección estricta de conflictos (409 Conflict):**
   - Misma clave enviada con un payload diferente arroja `409 Conflict` (`IDEMPOTENCY_CONFLICT`) informando discrepancia.
   - Peticiones concurrentes mientras la primera está en curso (`IN_PROGRESS`) devuelven `409 Conflict` para prevenir carreras de datos.
4. **Política de Replay Sensible y Revocación (DOC-22 fila 41, 89):**
   - Prohibido el replay ciego de datos sensibles sin verificar el estado actual.
   - Si el recurso referenciado (ej. pase QR) fue revocado, la revocación prevalece sobre la respuesta previa y deniega el replay sensible con `410 Gone`.
   - Si el actor perdió permisos, deniega el replay con `403 Forbidden`.
5. **Retención de 24 horas demo:** Expiración configurable de 24 horas tras la cual la clave puede ser reutilizada de forma segura.
6. **Esquema de persistencia dedicado:** Creación del modelo y tabla `idempotency_records` con migración Prisma reproducible.

---

## 2. Componentes Implementados

### 2.1 Contratos de Dominio Puro (`packages/contracts/src/index.ts`)

- **`IDEMPOTENCY_HEADER_NAME`**: Constante estándar `"idempotency-key"`.
- **`IDEMPOTENCY_TTL_SECONDS`**: Tiempo de retención de 24 horas (86,400 segundos).
- **`IdempotencyStatus`**: Enum con estados `IN_PROGRESS`, `COMPLETED` y `FAILED`.
- **`isValidIdempotencyKey()`**: Validador de formato seguro (longitud 16-128, caracteres alfanuméricos y guiones).
- **`canonicalizeJson()`** y **`hashPayload()`**: Serialización canónica recursiva con ordenamiento determinista de propiedades y hashing SHA-256.
- **`hashIdempotencyKey()`**: Hashing SHA-256 unidireccional con salt para la clave.
- **`canReplayIdempotentResult()`**: Lógica pura para validar elegibilidad de replay sensible verificando revocación del recurso y autorización del actor.
- **`ApiErrorCode.IDEMPOTENCY_CONFLICT`**: Código canónico de error mapeado a HTTP 409.

### 2.2 Persistencia y Migración Prisma (`prisma/`)

- Modelo `IdempotencyRecord` en `prisma/schema.prisma` mapeado a `idempotency_records`:
  - `id`: UUID (Primary Key)
  - `actorId`: VARCHAR(100)
  - `operation`: VARCHAR(100)
  - `keyHash`: VARCHAR(128)
  - `payloadHash`: VARCHAR(128)
  - `status`: VARCHAR(30) (`IN_PROGRESS`, `COMPLETED`, `FAILED`)
  - `statusCode`: INTEGER
  - `responseBody`: JSONB
  - `authorizedResultReference`: VARCHAR(150)
  - `createdAt`: TIMESTAMPTZ(6)
  - `expiresAt`: TIMESTAMPTZ(6)
  - Índice único: `@@unique([actorId, operation, keyHash], map: "uq_idempotency_actor_operation_key")`
  - Índice de expiración: `@@index([expiresAt], map: "idx_idempotency_expires_at")`
- Migración reproducible: `prisma/migrations/20261006153000_create_idempotency_records/migration.sql`.

### 2.3 Backend NestJS (`apps/api/src/common/idempotency/`)

- **`IdempotencyService`**:
  - `acquireLockOrGetRecord()`: Control atómico de bloqueo inicial `IN_PROGRESS`, verificación de expiración (> 24h), detección de payload mismatch (409) y operaciones concurrentes en vuelo (409).
  - `commitSuccess()`: Actualización a `COMPLETED` con status HTTP y body de respuesta seguro.
  - `markFailed()`: Marcado como `FAILED` ante errores no recuperables.
  - `verifyReplayEligibility()`: Regla ética de DOC-22 que lanza `410 Gone` si el recurso referenciado fue revocado.
  - `IdempotencyConflictException`: Excepción canónica con código `IDEMPOTENCY_CONFLICT` (HTTP 409).
- **Decorador `@Idempotent()`**: Marca declarativamente operaciones sensibles especificando el nombre de la operación y obligatoriedad.
- **`IdempotencyInterceptor`**: Interceptor global de NestJS registrado vía `APP_INTERCEPTOR`, que intercepta endpoints decorados, extrae la cabecera `Idempotency-Key`, gestiona el lock/replay, revalida autorización y asigna la cabecera de respuesta `X-Idempotent-Replayed: true`.
- **`IdempotencyModule`**: Módulo exportando los servicios e interceptores.

---

## 3. Pruebas y Evidencia de Ejecución

### 3.1 Pruebas de Contratos (`packages/contracts/src/index.spec.ts`)

```
✓ Idempotencia Transaccional (CM-SEC-005 / RNF-REL-05, RNF-REL-06, DOC-22) (6 tests)
  ✓ debe definir la cabecera estándar y el TTL de 24 horas demo
  ✓ debe validar formato seguro de clave de idempotencia (16-128 caracteres)
  ✓ debe calcular hash determinista e insensible al orden de propiedades del payload (SHA-256)
  ✓ debe calcular hash determinista para la clave de idempotencia
  ✓ debe mapear ApiErrorCode.IDEMPOTENCY_CONFLICT a código HTTP 409
  ✓ debe evaluar adecuadamente condiciones de replay sensible impidiendo replay si el recurso está revocado (DOC-22)
```

### 3.2 Pruebas Unitarias de Backend (`apps/api/src/common/idempotency/`)

```
✓ src/common/idempotency/idempotency.service.spec.ts (11 tests)
  ✓ acquireLockOrGetRecord > debe rechazar claves con formato inválido o < 16 chars
  ✓ acquireLockOrGetRecord > debe crear un nuevo registro IN_PROGRESS cuando no existe previo
  ✓ acquireLockOrGetRecord > debe devolver isReplay=true y registro guardado ante repetición
  ✓ acquireLockOrGetRecord > debe lanzar 409 Conflict si el payload es diferente (DOC-22)
  ✓ acquireLockOrGetRecord > debe lanzar 409 Conflict si la operación está aún en curso (IN_PROGRESS)
  ✓ acquireLockOrGetRecord > debe permitir reintentar si el registro anterior ha expirado (> 24h)
  ✓ commitSuccess y markFailed > debe actualizar el registro a COMPLETED
  ✓ commitSuccess y markFailed > debe marcar el registro como FAILED ante error
  ✓ verifyReplayEligibility > debe rechazar replay con 410 Gone si el recurso fue revocado
  ✓ verifyReplayEligibility > debe rechazar replay con 403 Forbidden si el actor no está autorizado
  ✓ verifyReplayEligibility > debe permitir replay cuando no está revocado y el actor está autorizado

✓ src/common/idempotency/idempotency.interceptor.spec.ts (5 tests)
  ✓ debe pasar directamente sin procesar si la ruta no tiene el decorador @Idempotent
  ✓ debe rechazar con BadRequestException si la ruta exige Idempotency-Key y no fue enviada
  ✓ debe devolver la respuesta almacenada con x-idempotent-replayed=true cuando es replay
  ✓ debe ejecutar el handler y hacer commitSuccess al terminar una primera petición
  ✓ debe marcar el registro como FAILED si el handler arroja una excepción
```

### 3.3 Pruebas de Integración HTTP Supertest (`apps/api/test/idempotency.api.spec.ts`)

```
✓ test/idempotency.api.spec.ts (8 tests)
  ✓ 1. Debe ejecutar y guardar el resultado en la primera petición con clave válida
  ✓ 2. Debe reproducir la respuesta idéntica con x-idempotent-replayed=true sin volver a ejecutar el efecto (Idempotencia)
  ✓ 3. Debe responder 409 Conflict ante la misma clave con payload diferente (DOC-22)
  ✓ 4. Debe rechazar claves con formato inválido o longitud menor a 16 caracteres con 400 Bad Request
  ✓ 5. Debe rechazar con 400 Bad Request cuando la cabecera Idempotency-Key es obligatoria y se omite
  ✓ 6. Debe permitir peticiones sin Idempotency-Key si la operación está marcada como no obligatoria (required: false)
  ✓ 7. Debe aislar claves por actor impidiendo colisión entre Estudiante A y Estudiante B (Anti-IDOR)
  ✓ 8. Debe impedir replay sensible y responder 410 Gone si el recurso referenciado fue revocado (DOC-22)
```

---

## 4. Métricas de Pruebas Acumuladas

| Métrica | Valor |
| --- | --- |
| **Pruebas previas** | **195** |
| **Pruebas nuevas (CM-SEC-005)** | **30** (6 contratos + 16 unitarias backend + 8 integración HTTP) |
| **Total acumulado** | **225** |
| **Resultados** | **100% PASS** (208 passed, 17 skipped en DB local sin Docker, 0 fallos) |
