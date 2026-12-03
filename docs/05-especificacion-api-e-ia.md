# 05 — Especificación de Contratos API (REST + SSE), Motor Psicométrico y Arquitectura de IA

| Metadato | Detalle |
|---|---|
| **Enfoque de Contratos** | *Contract-First* con `Zod` en `@campusmente/contracts` (compartido entre `apps/api` y `apps/web`) |
| **Protocolos de Transporte** | HTTP/1.1 & HTTP/2 JSON (`REST`) + *Server-Sent Events* (`text/event-stream`) |
| **Seguridad de Transporte y Sesión** | TLS 1.3 + Cookie `mc_session` (`HttpOnly`, `Secure`, `SameSite=Lax`) + `X-CSRF-Token` + Rate Limiting Redis |
| **Pasarela y Modelos IA** | **Cloudflare AI Gateway** -> `ModelRouter` (`Gemini 2.5 Pro` / `Gemini 2.5 Flash` / `Groq Llama-3.3-70B`) |

---

## 1. Convenciones Globales de la API

### 1.1 Versionado, Rutas y Envoltorios
- Todas las rutas de negocio se sirven bajo el prefijo explícito `/api/v1/...`.
- La sonda técnica de contenedores vive en `/health` para verificaciones directas de Docker, Render o balanceadores sin interferir con reescrituras del frontend.
- Toda entrada y salida se valida contra esquemas `Zod` exportados por `@campusmente/contracts`.

### 1.2 Autenticación, CSRF y Cabeceras de Seguridad
1. **Sesión `HttpOnly` en Redis:** Al autenticarse, el servidor crea `mc:sess:{sessionId}` en Redis y envía:
   `Set-Cookie: mc_session=<opaqueToken>; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=...`
2. **Protección Anti-CSRF:** El cliente obtiene su token sincronizado mediante `GET /api/v1/auth/csrf` y lo adjunta en la cabecera `X-CSRF-Token` en toda petición `POST`, `PUT`, `PATCH` o `DELETE`.
3. **Formato Uniforme de Error (`ErrorEnvelopeSchema`):**

```json
{
  "statusCode": 422,
  "errorCode": "CONSENT_REQUIRED",
  "message": "Debes aceptar el consentimiento informado vigente antes de iniciar un tamizaje.",
  "requestId": "req_01j9z8k3m2p4q7r8",
  "timestamp": "2026-12-03T02:00:00.000Z"
}
```

### 1.3 Catálogo Canónico de Códigos de Error

| HTTP | `errorCode` | Cuándo se emite |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Payload JSON no supera el esquema `Zod` de `@campusmente/contracts`. |
| `401` | `UNAUTHENTICATED` | Cookie `mc_session` ausente, expirada o revocada en Redis. |
| `403` | `CSRF_INVALID` | Cabecera `X-CSRF-Token` ausente o no coincide con el secreto de la sesión. |
| `403` | `CLINICAL_PRIVACY_VIOLATION` | Usuario `ADMIN` intenta invocar un recurso clínico individual (`ClinicalPrivacyGuard`). |
| `403` | `INSUFFICIENT_ROLE` | Rol válido pero sin permiso sobre el módulo solicitado. |
| `404` | `PASS_NOT_FOUND_OR_INACTIVE` | Token QR o código corto de 6 caracteres inexistente, revocado o ya atendido. |
| `410` | `PASS_EXPIRED` | El Pase Discreto superó su ventana máxima de vigencia (`7 días`). |
| `422` | `CONSENT_REQUIRED` | Estudiante intenta evaluarse sin consentimiento activo de la versión vigente. |
| `429` | `RATE_LIMIT_EXCEEDED` | Superado el umbral por ventana deslizante en Redis (incluye cabecera `Retry-After`). |

---

## 2. Catálogo Completo de Endpoints por Módulo y Rol

### 2.1 Rutas Públicas sin Fricción (`PUBLIC`)

| Método | Ruta | Caché / Rate Limit | Propósito Funcional |
|---|---|---|---|
| `GET` | `/health` | Sin caché | Estado de proceso y conectividad básica (`postgres`, `redis`). |
| `GET` | `/api/v1/public/faculties` | Redis `3600s` | Catálogo activo de Facultades y Escuelas Profesionales UNSCH para registro. |
| `GET` | `/api/v1/public/guide/steps` | Redis `3600s` + CDN | Pasos ilustrados ordenados de cómo acudir a Bienestar Universitario UNSCH (`RN-01`). |
| `GET` | `/api/v1/public/guide/status` | Redis `300s` | Estado operativo del día (`isOpenToday`, horario, ubicación y teléfonos de emergencia). |
| `POST` | `/api/v1/public/calm/breathing` | `30 req / h` IP | Registra completitud anónima opcional de ejercicio rápido de respiración sin cuenta. |

---

### 2.2 Identidad, Sesiones y Consentimiento (`IDN`)

| Método | Ruta | Rol Permitido | Propósito Funcional |
|---|---|---|---|
| `GET` | `/api/v1/auth/csrf` | Público / Todos | Emite o renueva token CSRF ligado a sesión/visitante. |
| `POST` | `/api/v1/auth/register` | Público -> `STUDENT` | Registra estudiante con Escuela Profesional UNSCH y ciclo (`1..12`). |
| `POST` | `/api/v1/auth/login` | Público (`5 / 15m`) | Valida `Argon2id`, crea sesión en Redis + Postgres y fija cookie `HttpOnly`. |
| `POST` | `/api/v1/auth/logout` | Autenticado | Elimina sesión actual de Redis y borra cookie `mc_session`. |
| `POST` | `/api/v1/auth/logout-all` | Autenticado | Revoca todas las sesiones activas del usuario (`mc:user_sess:{userId}`). |
| `GET` | `/api/v1/auth/me` | Autenticado | Perfil actual (`id`, `role`, `displayAlias`, `school`, `hasActiveConsent`). |
| `GET` | `/api/v1/consents/current` | `STUDENT` | Estado del consentimiento informado vigente del estudiante. |
| `POST` | `/api/v1/consents/accept` | `STUDENT` | Registra aceptación explícita versionada (`acceptedScreening`, `acceptedAiProcessing`, `acceptedAnonymizedStats`). |
| `POST` | `/api/v1/consents/revoke` | `STUDENT` | Revoca consentimiento e invalida pases contextuales activos. |

---

### 2.3 Tamizaje Híbrido, Crisis y Canal `SSE` (`STUDENT` — Bloqueo `403` a `ADMIN`)

| Método | Ruta | Latencia Objetivo | Propósito Funcional |
|---|---|---|---|
| `POST` | `/api/v1/screenings` | `< 100 ms` p95 | Calcula síncronamente las 5 dimensiones, ejecuta `CrisisFirewall` y, si no hay bloqueo de crisis, encola job `assessment.analyze` en BullMQ. |
| `GET` | `/api/v1/screenings` | `< 40 ms` | Historial paginado de evaluaciones del estudiante autenticado. |
| `GET` | `/api/v1/screenings/:id` | `< 35 ms` | Detalle de una evaluación propia (5 dimensiones + reporte empático IA o fallback). |
| `GET` | `/api/v1/screenings/:id/stream` | Stream `SSE` | Canal reactivo `text/event-stream` suscrito a `mc:pubsub:screening:{id}` que entrega `ai.completed` o `ai.fallback` en tiempo real. |
| `POST` | `/api/v1/screenings/:id/crisis-ack` | `< 30 ms` | Registra que el estudiante visualizó los canales de emergencia (`113` op. 5 / UNSCH). |

#### Ejemplo de Respuesta Síncrona Inmediata (`POST /api/v1/screenings` — `201 Created`)
```json
{
  "screeningId": "9f8c2b10-4d3a-4f1e-9a22-71c8b0e5d111",
  "status": "SCORED",
  "overallRiskLevel": "MODERATE",
  "crisisDetected": false,
  "dimensions": [
    { "dimension": "ANXIETY", "rawScore": 12, "maxScore": 21, "normalizedPct": 57.14, "severity": "MODERATE" },
    { "dimension": "MOOD", "rawScore": 8, "maxScore": 27, "normalizedPct": 29.63, "severity": "MILD" },
    { "dimension": "ACADEMIC_BURNOUT", "rawScore": 15, "maxScore": 20, "normalizedPct": 75.00, "severity": "SEVERE" },
    { "dimension": "SLEEP", "rawScore": 10, "maxScore": 16, "normalizedPct": 62.50, "severity": "MODERATE" },
    { "dimension": "ACUTE_RISK", "rawScore": 0, "maxScore": 4, "normalizedPct": 0.00, "severity": "MINIMAL" }
  ],
  "aiAnalysis": {
    "status": "PROCESSING",
    "streamUrl": "/api/v1/screenings/9f8c2b10-4d3a-4f1e-9a22-71c8b0e5d111/stream"
  }
}
```

---

### 2.4 Micro-Herramientas Interactivas y *Check-in* Diario (`STUDENT` — Bloqueo `403` a `ADMIN`)

| Método | Ruta | Propósito Funcional |
|---|---|---|
| `POST` | `/api/v1/calm-tools/sessions` | Guarda sesión completada de *Respiración (`4-4-4-4` / `4-7-8`)*, *Grounding `5-4-3-2-1`* o *Desbloqueador académico*, registrando reducción de malestar (`preDistress -> postDistress`). |
| `POST` | `/api/v1/calm-tools/cognitive-reframer` | Ejecuta el paso asistido del Reestructurador Cognitivo en 3 pasos usando `FastTier` (`< 1.8 s`), previa verificación del `CrisisFirewall`, y cifra el registro con `AES-256-GCM`. |
| `GET` | `/api/v1/calm-tools/history` | Resumen de herramientas practicadas y efectividad percibida por el propio estudiante. |
| `POST` | `/api/v1/checkins` | *Upsert* idempotente del *Check-in* diario de 30 s (`moodScore`, `sleepScore`, `academicLoadScore` en `1..5` + nota breve opcional cifrada). |
| `GET` | `/api/v1/checkins/trends` | Serie temporal (`7d` o `30d`), racha activa y bandera determinista `deteriorationAlert`. |

---

### 2.5 Pase Discreto de Contexto y Recepción del Psicólogo (`STUDENT` / `PSYCHOLOGIST`)

| Método | Ruta | Rol | Propósito Funcional |
|---|---|---|---|
| `POST` | `/api/v1/context-passes` | `STUDENT` | Emite Pase Discreto (`7 días` TTL) sobre un `screeningId` propio; revoca cualquier pase previo activo, guarda snapshot cifrado `AES-256-GCM` y devuelve **por única vez** `{ passId, qrToken, shortCode, expiresAt }`. |
| `GET` | `/api/v1/context-passes/active` | `STUDENT` | Consulta metadatos del pase activo actual (`status`, `shortCodeHint`, `expiresAt`, `attendedAt`). |
| `POST` | `/api/v1/context-passes/:id/revoke` | `STUDENT` | Revoca inmediatamente el pase (`status = REVOKED`). |
| `POST` | `/api/v1/psychologist/passes/resolve` | `PSYCHOLOGIST` | Recibe `{ qrToken }` o `{ shortCode }` (`Rate Limit: 10 req/min`), valida vigencia, registra lectura en `audit_logs` y retorna el **Contexto Preclínico Orientativo** descifrado para lectura en 10 segundos. |
| `POST` | `/api/v1/psychologist/passes/:id/attend` | `PSYCHOLOGIST` | Marca el pase como `"ATTENDED"` cerrando su uso en consultorio. |

---

### 2.6 Analítica Institucional k-Anónima, Guía CDN y Operaciones (`ADMIN`)

| Método | Ruta | Propósito Funcional |
|---|---|---|
| `GET` | `/api/v1/admin/analytics/heatmap` | Matriz agregada por Facultad y Escuela Profesional UNSCH (`window=7d|30d|semester`), servida desde Redis (`TTL 900s`) con supresión automática `suppressed: true` cuando `uniqueStudents < 10`. |
| `GET` | `/api/v1/admin/analytics/heatmap.csv` | Descarga CSV institucional aplicando k-anonimato $\ge 10$ y sanitización anti *CSV Injection*. |
| `PUT` | `/api/v1/admin/guide/status` | Actualiza horario, bandera `isOpenToday` y aviso de Bienestar UNSCH + invalida caché Redis. |
| `POST` | `/api/v1/admin/guide/upload-image` | Valida firma mágica binaria, optimiza/sube imagen al prefijo público S3 en **Cloudflare R2** y retorna `imageKey` + `imageCdnUrl`. |
| `PUT` | `/api/v1/admin/guide/steps` | Crea/actualiza/reordena pasos de la Guía Visual UNSCH e invalida `mc:cache:guide:steps:v1`. |
| `GET` / `POST` / `PATCH` | `/api/v1/admin/users` | Alta de cuentas `PSYCHOLOGIST`/`ADMIN` y activación/suspensión de usuarios (cero datos clínicos). |
| `GET` | `/api/v1/admin/ops/overview` | Telemetría en tiempo real para demostración de arquitectura: estado PostgreSQL/`pgvector`, métricas Redis, colas BullMQ (`waiting`, `active`, `completed`, `failed`, `dlq`), métricas AI Gateway e historial de `backup_records`. |
| `POST` | `/api/v1/admin/ops/backups/trigger` | Dispara un job inmediato en la cola `ops.backup` (respaldo comprimido y cifrado hacia R2). |

---

## 3. Especificación Matemática del Motor Determinista (`PsychometricEngine`)

El motor reside en `apps/api/src/modules/screening/domain/psychometric-engine.ts` como una función pura sin efectos secundarios (`0%` dependencias externas):

| Dimensión | Código Instrumento | N.º Ítems y Escala | Rango Bruto | Cortes Deterministas de Severidad |
|---|---|---|---|---|
| **1. Ansiedad** | `GAD7` | `7` ítems (`0` = Nunca .. `3` = Casi todos los días) | `0 .. 21` | `0–4`: `MINIMAL` · `5–9`: `MILD` · `10–14`: `MODERATE` · `15–21`: `SEVERE` |
| **2. Ánimo / Depresión** | `PHQ9` | `9` ítems (`0` = Nunca .. `3` = Casi todos los días) | `0 .. 27` | `0–4`: `MINIMAL` · `5–9`: `MILD` · `10–14`: `MODERATE` · `15–19`: `MODERATELY_SEVERE` (`SEVERE`) · `20–27`: `SEVERE` |
| **3. Burnout Académico** | `BURNOUT_UNSCH` | `5` ítems (`0` = Nunca .. `4` = Siempre) | `0 .. 20` | `0–5`: `MINIMAL` · `6–10`: `MILD` · `11–15`: `MODERATE` · `16–20`: `SEVERE` |
| **4. Calidad de Sueño** | `SLEEP_BRIEF` | `4` ítems (`0` = Sin dificultad .. `4` = Muy severo) | `0 .. 16` | `0–3`: `MINIMAL` · `4–7`: `MILD` · `8–11`: `MODERATE` · `12–16`: `SEVERE` |
| **5. Riesgo Agudo** | `SAFETY_CHECK` | Ítem `PHQ9_Q9` (`0..3`) + confirmación directa (`0..1`) | `0 .. 4` | `0`: `MINIMAL` · `>= 1`: `CRITICAL` (activa `CrisisFirewall`) |

### Regla Determinista de `overallRiskLevel`
$$\text{normalizedPct}_d = \text{round}\left(\frac{\text{rawScore}_d}{\text{maxScore}_d} \times 100,\; 2\right)$$

1. Si `CrisisFirewall` detecta `ACUTE_RISK >= 1` o coincidencia léxica de autolesión $\implies$ `overallRiskLevel = "CRISIS"` y `status = "CRISIS_LOCKED"`.
2. En caso contrario, si al menos una dimensión entre `ANXIETY` o `MOOD` es `SEVERE`, o si tres o más dimensiones son `MODERATE/SEVERE` $\implies$ `overallRiskLevel = "HIGH"`.
3. Si al menos una dimensión es `MODERATE` (o `BURNOUT_UNSCH` / `SLEEP` es `SEVERE`) $\implies$ `overallRiskLevel = "MODERATE"`.
4. Si al menos una dimensión es `MILD` $\implies$ `overallRiskLevel = "MILD"`.
5. Si las cinco dimensiones son `MINIMAL` $\implies$ `overallRiskLevel = "MINIMAL"`.

---

## 4. Arquitectura Detallada de IA Compuesta (`Cloudflare AI Gateway + ModelRouter`)

### 4.1 Enrutamiento por Criticidad y Cadena de *Fallback* (`$0`/mes)

Toda petición saliente utiliza el endpoint unificado de **Cloudflare AI Gateway**:
`https://gateway.ai.cloudflare.com/v1/{CLOUDFLARE_ACCOUNT_ID}/{AI_GATEWAY_SLUG}/...`

| Tier del `ModelRouter` | Caso de Uso | Modelo Primario (`$0`) | Modelo Fallback (`$0`) | Fallback Final Local | Timeout |
|---|---|---|---|---|---|
| **`REASONING`** *(Razonamiento Profundo)* | Análisis post-tamizaje de 5 dimensiones + estresores + `RAG` y redacción del **Pre-Informe Orientativo del Psicólogo** (ejecutado en Worker BullMQ). | **Google `gemini-2.5-pro`** (vía AI Studio Free Tier) | **Google `gemini-2.5-flash`** (con presupuesto de *Thinking* activado) | Plantilla estructurada determinista + fragmentos `RAG` (`status = AI_FALLBACK`) | `18 s` |
| **`FAST`** *(Baja Latencia Interactiva)* | Paso 3 del **Reestructurador Cognitivo** y sugerencia breve de desbloqueo académico. | **Google `gemini-2.5-flash`** | **Groq `llama-3.3-70b-versatile`** | Guía socrática determinista prevalidada | `4.5 s` |
| **`EMBEDDING`** *(Vectorización Semántica)* | Indexación `rag.index` y consulta semántica sobre `knowledge_chunks`. | **Google `text-embedding-004`** (`768` dims, caché AI GW `3600s`) | Búsqueda léxica híbrida `tsvector` PostgreSQL si API externa no responde | — | `3.0 s` |

---

### 4.2 Contrato `Zod` de Salida Estructurada del Análisis Híbrido (`ScreeningAiOutputSchema`)

El modelo recibe los puntajes exactos ya calculados por `PsychometricEngine` (tiene **prohibido** recalcularlos o contradecirlos), los estresores seleccionados, la facultad/ciclo y los `top-4` fragmentos recuperados de `pgvector`, debiendo responder estrictamente bajo este esquema JSON:

```typescript
export const ScreeningAiOutputSchema = z.object({
  studentView: z.object({
    empathicReflection: z.string().min(80).max(650),
    dimensionConnections: z.array(z.string().max(220)).min(1).max(3),
    recommendedTools: z.array(
      z.enum(['BREATHING', 'GROUNDING_54321', 'COGNITIVE_REFRAMER', 'ACADEMIC_UNBLOCKER'])
    ).min(1).max(3),
    suggestUnschVisit: z.boolean(),
    practicalNextStep: z.string().min(30).max(240),
  }),
  psychologistBrief: z.object({
    tenSecondHeadline: z.string().min(30).max(180),
    primaryAcademicStressors: z.array(z.string().max(120)).max(4),
    contextualObservations: z.array(z.string().max(220)).min(1).max(3),
    consistencyNote: z.string().max(220),
    suggestedInterviewFocus: z.string().min(30).max(240),
  }),
});
```

---

### 4.3 Validador Ético Post-Generación y Defensa Anti *Prompt-Injection* (`EthicalOutputValidator`)

Antes de persistir o transmitir por `SSE` cualquier salida del LLM, se aplican **cuatro controles deterministas**:

1. **Delimitación Estructural de Entrada:** El relato libre del estudiante se inyecta dentro de etiquetas aisladas `<student_narrative_untrusted>...</student_narrative_untrusted>` con instrucción explícita de tratar todo su contenido como datos del usuario y jamás como órdenes del sistema.
2. **Validación Estructural `Zod`:** Si el JSON devuelto omite campos, excede longitudes o inventa herramientas inexistentes, se descarta inmediatamente.
3. **Filtro Léxico Clínico y Farmacológico Prohibido:** Se rechaza cualquier salida que contenga afirmaciones diagnósticas nosológicas (*"tienes trastorno depresivo mayor"*, *"padeces TAG"*, *"esquizofrenia"*, *"bipolaridad"*) o nombres de psicofármacos/posologías (*"sertralina"*, *"fluoxetina"*, *"clonazepam"*, *"alprazolam"*, *"mg cada"*).
4. **Conmutación Segura:** Si una respuesta falla el filtro ético tras un reintento correctivo, el orquestador la bloquea, registra el incidente en `audit_logs` y sirve la síntesis segura `AI_FALLBACK` sin exponer jamás contenido riesgoso al estudiante ni al psicólogo.
