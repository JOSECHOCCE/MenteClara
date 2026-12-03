# 04 — Modelo de Datos, Almacenamiento Vectorial, Caché, Colas y S3/R2

| Metadato | Detalle |
|---|---|
| **Motor Relacional y Vectorial** | **PostgreSQL 16** + extensiones `pgcrypto` y `vector` (`pgvector 0.7+`) vía **Prisma ORM** |
| **Motor en Memoria y Colas** | **Redis 7** (`ioredis` para Sesiones/Cache-Aside/PubSub + `BullMQ` para colas asíncronas) |
| **Almacenamiento de Objetos** | **Protocolo S3** (`@aws-sdk/client-s3`) sobre **Cloudflare R2** + **Cloudflare CDN** |
| **Total de Entidades Relacionales** | **19 tablas** normalizadas, sin tablas huérfanas ni acoplamiento de agenda médica |

---

## 1. Arquitectura Políglota Controlada de Persistencia

Cada dato en **MenteClara UNSCH (`v2`)** reside en el motor técnicamente óptimo según su patrón de acceso, durabilidad y sensibilidad:

1. **PostgreSQL 16 + `pgvector` (Fuente de Verdad ACID + Búsqueda Semántica):** Resguarda identidad, catálogo académico UNSCH, evaluaciones de 5 dimensiones, reportes IA, pases cifrados, auditoría inmutable y fragmentos vectorizados `vector(768)` para `RAG`.
2. **Redis 7 (Baja Latencia `< 5 ms`, Estado Efímero y Orquestación Asíncrona):** Gestiona sesiones activas revocables al instante, contadores de *Rate Limiting*, caché *Cache-Aside*, colas de trabajo **BullMQ** con *Dead-Letter Queues* y canales `Pub/Sub` para *Server-Sent Events (`SSE`)*.
3. **Cloudflare R2 S3 + CDN (Objetos Binarios Inmutables y Respaldos Off-Site):** Sirve ilustraciones WebP de la Guía Visual UNSCH desde el borde global CDN y almacena en un prefijo privado los volcados diarios de PostgreSQL comprimidos y cifrados con `AES-256-GCM`.

---

## 2. Diagrama Entidad-Relación Completo (`ERD`)

```mermaid
erDiagram
    faculties ||--o{ schools : "agrupa"
    schools ||--o{ users : "pertenece (STUDENT)"
    schools ||--o{ screenings : "snapshot escuela"

    users ||--o{ sessions : "mantiene"
    users ||--o{ consents : "otorga"
    users ||--o{ screenings : "realiza"
    users ||--o{ calm_tool_sessions : "practica"
    users ||--o{ daily_checkins : "registra"
    users ||--o{ context_passes : "emite (STUDENT)"
    users ||--o{ context_passes : "atiende (PSYCHOLOGIST)"
    users ||--o{ audit_logs : "ejecuta"

    screenings ||--|{ screening_answers : "contiene 25+ items"
    screenings ||--|{ screening_dimension_scores : "puntua 5 dimensiones"
    screenings ||--o| ai_preclinical_reports : "genera analisis IA"
    screenings ||--o| crisis_events : "dispara si riesgo agudo"
    screenings ||--o{ context_passes : "origina pase"
    screenings ||--o{ calm_tool_sessions : "sugiere herramienta"

    knowledge_documents ||--|{ knowledge_chunks : "fragmenta vector(768)"

    faculties {
        uuid id PK
        varchar code UK
        varchar name
        boolean is_active
        timestamptz created_at
    }

    schools {
        uuid id PK
        uuid faculty_id FK
        varchar code UK
        varchar name
        boolean is_active
        timestamptz created_at
    }

    users {
        uuid id PK
        varchar email UK
        text password_hash
        varchar role "STUDENT | PSYCHOLOGIST | ADMIN"
        varchar display_alias
        uuid school_id FK "nullable para staff"
        smallint academic_cycle "1..12 nullable"
        varchar status "ACTIVE | SUSPENDED"
        timestamptz last_login_at
        timestamptz created_at
        timestamptz updated_at
    }

    sessions {
        uuid id PK
        uuid user_id FK
        char_64 token_hash UK
        char_64 csrf_secret_hash
        char_64 ip_hash
        varchar user_agent
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz created_at
    }

    consents {
        uuid id PK
        uuid user_id FK
        varchar version
        boolean accepted_screening
        boolean accepted_ai_processing
        boolean accepted_anonymized_stats
        char_64 ip_hash
        timestamptz accepted_at
        timestamptz revoked_at
    }

    wellness_guide_steps {
        uuid id PK
        smallint step_number UK
        varchar slug UK
        varchar title
        varchar summary
        text instructions_md
        varchar image_key
        varchar image_cdn_url
        varchar location_hint
        jsonb required_documents
        boolean is_published
        uuid updated_by_id FK
        timestamptz updated_at
    }

    service_status {
        smallint id PK "singleton = 1"
        boolean is_open_today
        varchar attention_hours
        varchar location_name
        varchar location_reference
        text announcement_banner
        varchar emergency_phone_unsch
        uuid updated_by_id FK
        timestamptz updated_at
    }

    knowledge_documents {
        uuid id PK
        varchar slug UK
        varchar title
        varchar dimension_tag
        varchar source_reference
        text content_md
        char_64 checksum_sha256
        varchar index_status "PENDING | INDEXED | FAILED"
        timestamptz updated_at
    }

    knowledge_chunks {
        uuid id PK
        uuid document_id FK
        smallint chunk_index
        text content
        smallint token_count
        vector_768 embedding "HNSW cosine"
        jsonb metadata
        timestamptz created_at
    }

    screenings {
        uuid id PK
        uuid user_id FK
        uuid school_id_snapshot FK
        smallint academic_cycle_snapshot
        varchar status "SCORED | AI_COMPLETED | AI_FALLBACK | CRISIS_LOCKED"
        varchar overall_risk_level "MINIMAL | MILD | MODERATE | HIGH | CRISIS"
        jsonb triggers_selected
        text free_text_encrypted "AES-256-GCM nullable"
        smallint encryption_key_version
        varchar ai_job_id
        timestamptz completed_at
        timestamptz created_at
    }

    screening_answers {
        uuid id PK
        uuid screening_id FK
        varchar instrument_code
        varchar question_code
        smallint raw_value
        timestamptz created_at
    }

    screening_dimension_scores {
        uuid id PK
        uuid screening_id FK
        varchar dimension "ANXIETY | MOOD | ACADEMIC_BURNOUT | SLEEP | ACUTE_RISK"
        smallint raw_score
        smallint max_score
        numeric normalized_pct
        varchar severity "MINIMAL | MILD | MODERATE | SEVERE | CRITICAL"
        varchar interpretation_key
    }

    ai_preclinical_reports {
        uuid id PK
        uuid screening_id FK_UK
        text student_empathic_summary
        jsonb identified_stressors
        jsonb recommended_tools
        jsonb rag_chunk_ids
        text psychologist_brief_encrypted "AES-256-GCM"
        smallint encryption_key_version
        varchar model_used
        varchar tier_used
        boolean gateway_cached
        integer latency_ms
        integer total_tokens
        boolean fallback_used
        timestamptz created_at
    }

    crisis_events {
        uuid id PK
        uuid screening_id FK_UK
        uuid user_id FK
        varchar trigger_source
        timestamptz acknowledged_resources_at
        timestamptz created_at
    }

    calm_tool_sessions {
        uuid id PK
        uuid user_id FK "nullable publico"
        uuid screening_id FK "nullable"
        varchar tool_type
        smallint pre_distress_level
        smallint post_distress_level
        text structured_payload_encrypted "AES-256-GCM nullable"
        smallint encryption_key_version
        boolean completed
        integer duration_seconds
        timestamptz created_at
    }

    daily_checkins {
        uuid id PK
        uuid user_id FK
        date checkin_date
        smallint mood_score "1..5"
        smallint sleep_score "1..5"
        smallint academic_load_score "1..5"
        text short_note_encrypted "AES-256-GCM nullable"
        smallint encryption_key_version
        timestamptz created_at
    }

    context_passes {
        uuid id PK
        uuid user_id FK
        uuid screening_id FK
        char_64 qr_token_hash UK
        char_64 short_code_hash UK
        char_2 short_code_hint
        text encrypted_clinical_snapshot "AES-256-GCM"
        smallint encryption_key_version
        varchar status "ACTIVE | ATTENDED | REVOKED | EXPIRED"
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz attended_at
        uuid attended_by_psychologist_id FK
        timestamptz created_at
    }

    audit_logs {
        uuid id PK
        uuid actor_user_id FK "nullable"
        varchar actor_role
        varchar action
        varchar resource_type
        varchar resource_id
        varchar outcome "SUCCESS | DENIED | ERROR"
        char_64 ip_hash
        jsonb metadata
        timestamptz created_at
    }

    backup_records {
        uuid id PK
        varchar triggered_by "CRON | MANUAL_ADMIN"
        varchar storage_key UK
        bigint size_bytes
        char_64 checksum_sha256
        smallint encryption_key_version
        varchar status "COMPLETED | FAILED | VERIFIED"
        integer duration_ms
        text error_message
        timestamptz created_at
    }
```

---

## 3. Diccionario Físico y Reglas de Integridad por Dominio

### 3.1 Dominio Institucional e Identidad (`faculties`, `schools`, `users`, `sessions`, `consents`)
- **`faculties` y `schools`:** Sembradas en `MC-004` con las 9 facultades y escuelas profesionales reales de la UNSCH. No se eliminan físicamente (`ON DELETE RESTRICT`); se desactivan con `is_active = false`.
- **`users`:**
  - Restricción de negocio: Si `role = 'STUDENT'`, `school_id` y `academic_cycle` (`CHECK (academic_cycle BETWEEN 1 AND 12)`) son obligatorios; si `role IN ('PSYCHOLOGIST', 'ADMIN')`, ambos son `NULL`.
  - `email` normalizado en minúsculas con índice único `ux_users_email`.
  - `password_hash` generado con `Argon2id` (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 4`).
- **`sessions`:** Persistencia de respaldo y trazabilidad sincronizada con Redis (`sess:{id}`). El token crudo viaja únicamente en la cookie `HttpOnly`; en BD solo reside `token_hash = SHA256(rawToken)`.
- **`consents`:** Registro histórico inmutable de aceptación y revocación (`revoked_at`). Para iniciar un tamizaje se verifica la existencia de un registro con `version = CURRENT_CONSENT_VERSION` y `revoked_at IS NULL`.

### 3.2 Dominio Guía Visual UNSCH y Base RAG (`wellness_guide_steps`, `service_status`, `knowledge_*`)
- **`wellness_guide_steps`:** Cada fila representa una tarjeta visual ilustrada de cómo acudir a Bienestar Universitario UNSCH (`step_number` único ordenado `1..N`), almacenando tanto la clave S3 (`image_key`) como la URL pública CDN (`image_cdn_url`).
- **`service_status`:** Tabla *singleton* (`CHECK (id = 1)`) para lectura ultrarrápida del horario vigente, estado abierto/cerrado hoy, ubicación física y aviso institucional.
- **`knowledge_documents` y `knowledge_chunks`:**
  - Cada guía psicoeducativa validada se divide en fragmentos semánticos de `~350–500` tokens con solapamiento de `60` tokens.
  - La columna `embedding` utiliza el tipo nativo `vector(768)` de `pgvector` compatible con `text-embedding-004` de Google AI Studio (`$0`).

### 3.3 Dominio Clínico-Preventivo (`screenings`, `screening_answers`, `screening_dimension_scores`, `ai_preclinical_reports`, `crisis_events`)
- **`screenings`:** Cabecera inmutable del tamizaje. Almacena `school_id_snapshot` y `academic_cycle_snapshot` para que las métricas históricas del Mapa de Calor UNSCH no se distorsionen cuando el estudiante avance de ciclo en semestres futuros.
- **`screening_answers`:** Clave única compuesta `UNIQUE (screening_id, question_code)` y `CHECK (raw_value BETWEEN 0 AND 4)`.
- **`screening_dimension_scores`:** Exactamente 5 filas por evaluación completada (`UNIQUE (screening_id, dimension)`), generadas en una única transacción ACID junto con `screenings` y `screening_answers`.
- **`ai_preclinical_reports`:** Relación `1:1` con `screenings`. Separa claramente el texto visible para el estudiante (`student_empathic_summary`) de la síntesis reservada al psicólogo (`psychologist_brief_encrypted`, cifrada con `AES-256-GCM`), además de almacenar telemetría completa de `Cloudflare AI Gateway` (`model_used`, `tier_used`, `gateway_cached`, `latency_ms`, `total_tokens`, `fallback_used`).
- **`crisis_events`:** Registro auditable de activación del cortafuegos determinista (`CRITICAL_ITEM_PHQ9_Q9`, `SAFETY_DIRECT_FLAG` o `LEXICAL_GUARDRAIL`), sin exponer texto íntimo en logs operativos.

### 3.4 Dominio Acompañamiento, Seguimiento y Pase Contextual (`calm_tool_sessions`, `daily_checkins`, `context_passes`)
- **`calm_tool_sessions`:** Soporta `user_id IS NULL` únicamente cuando un visitante público utiliza la respiración guiada rápida, y persiste progreso completo (con `structured_payload_encrypted` en el Reestructurador Cognitivo) para estudiantes autenticados.
- **`daily_checkins`:** Restricción `UNIQUE (user_id, checkin_date)` y `CHECK` en escala `1..5` para `mood_score`, `sleep_score` y `academic_load_score`.
- **`context_passes`:**
  - **Formato de cifrado `AES-256-GCM`:** Cadena serializada `v{keyVersion}:{ivBase64}:{authTagBase64}:{ciphertextBase64}`.
  - **Doble vía de resolución segura:** `qr_token_hash` (`SHA-256` sobre token aleatorio de `32 bytes`) y `short_code_hash` (`HMAC-SHA256` sobre código legible de `6` caracteres del alfabeto sin ambigüedad `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, con espacio de $32^6 = 1,073,741,824$ combinaciones + expiración corta + *Rate Limit* estricto).
  - **Snapshot autocontenido:** Al emitirse, congela la fotografía exacta autorizada por el estudiante para que la lectura del psicólogo tome `< 30 ms` (una sola búsqueda indexada + descifrado en memoria, sin múltiples `JOIN` pesados).

### 3.5 Dominio Auditoría y Operaciones (`audit_logs`, `backup_records`)
- **`audit_logs`:** Tabla estrictamente *append-only*. La capa de repositorio no implementa métodos `update` ni `delete`.
- **`backup_records`:** Bitácora técnica verificable desde la consola `ADMIN` para demostrar en vivo la ejecución, tamaño, hash `SHA-256` y estado de verificación de los respaldos cifrados en Cloudflare R2.

---

## 4. Estrategia de Índices Relacionales y Vectoriales (`HNSW`)

```sql
-- 1. Índice vectorial HNSW en pgvector para recuperación semántica RAG (< 15 ms)
CREATE INDEX idx_knowledge_chunks_embedding_hnsw
  ON knowledge_chunks
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- 2. Historial cronológico de evaluaciones del estudiante
CREATE INDEX idx_screenings_user_completed
  ON screenings (user_id, completed_at DESC);

-- 3. Agregación rápida para Mapa de Calor k-anónimo por Escuela UNSCH y ventana temporal
CREATE INDEX idx_screenings_school_completed_risk
  ON screenings (school_id_snapshot, completed_at DESC, overall_risk_level);

-- 4. Serie temporal de check-ins diarios (7d / 30d)
CREATE INDEX idx_daily_checkins_user_date
  ON daily_checkins (user_id, checkin_date DESC);

-- 5. Resolución instantánea de pases activos y barrido de expiración
CREATE INDEX idx_context_passes_status_expires
  ON context_passes (status, expires_at)
  WHERE status = 'ACTIVE';

-- 6. Consultas de auditoría de seguridad por fecha, acción y resultado
CREATE INDEX idx_audit_logs_created_action
  ON audit_logs (created_at DESC, action, outcome);
```

---

## 5. Diseño de Espacios de Claves en Redis (`Keyspace Topology`)

Todas las claves llevan el prefijo de entorno `mc:` para permitir coexistencia limpia y pruebas aisladas:

| Espacio de Clave | Tipo Redis | Contenido | TTL | Política de Invalidación |
|---|---|---|---|---|
| `mc:sess:{sessionId}` | `HASH` | `userId`, `role`, `schoolId`, `csrfHash`, `expiresAt` | `7d` (`STUDENT`) / `12h` (`STAFF`) | Borrado inmediato en logout, suspensión o cambio de contraseña. |
| `mc:user_sess:{userId}` | `SET` | Conjunto de `sessionId` activos del usuario | `7d` | Permite revocación global instantánea de todos los dispositivos. |
| `mc:rl:{scope}:{subject}` | `ZSET` / `STRING` | Contador deslizante de peticiones por IP o `userId` | `60s` a `3600s` | Expiración automática de ventana (`login`, `pass_lookup`, `ai_call`). |
| `mc:cache:guide:steps:v1` | `STRING` (JSON) | Lista ordenada de pasos publicados de la Guía UNSCH | `3600s` (1 h) | Invalidación inmediata al crear/editar/reordenar pasos desde `ADMIN`. |
| `mc:cache:guide:status:v1` | `STRING` (JSON) | Horario, bandera `isOpenToday` y aviso de Bienestar UNSCH | `300s` (5 min) | Invalidación inmediata al actualizar estado operativo desde `ADMIN`. |
| `mc:cache:heatmap:{window}:{scope}` | `STRING` (JSON) | Matriz agregada k-anónima ($k \ge 10$) por Facultad/Escuela | `900s` (15 min) | Expiración natural o refresco explícito desde consola `ADMIN`. |
| `mc:sse:state:{screeningId}` | `STRING` (JSON) | Último evento emitido del análisis IA para reconexión móvil | `600s` (10 min) | Se escribe al concluir el Worker IA para evitar condiciones de carrera SSE. |
| `mc:pubsub:screening:{screeningId}` | `PUBSUB` | Evento en tiempo real `ai.completed` / `ai.fallback` | Efímero | Canal suscrito por el controlador `SSE` mientras el cliente espera. |
| `bull:assessment.analyze:*` | Estructuras `BullMQ` | Jobs en espera, activos, reintentos y métricas | Retención acotada (`100` últimos) | Limpieza automática (`removeOnComplete: 100`, `removeOnFail: 250`). |

---

## 6. Estructura de Buckets y Prefijos en Object Storage S3 (`Cloudflare R2`)

El adaptador `S3StorageAdapter` opera sobre un único bucket `menteclara-unsch` particionado lógicamente con políticas de acceso estrictamente diferenciadas:

```text
s3://menteclara-unsch/
├── public/
│   └── guide/
│       └── steps/
│           ├── 01-ubicacion-ogbu-unsch-a81f3c.webp
│           ├── 02-documentos-ventanilla-94c2e1.webp
│           ├── 03-horario-triaje-presencial-3d07b9.webp
│           └── 04-presentar-pase-menteclara-7f12a4.webp
└── private/
    └── backups/
        └── postgres/
            └── 2026/
                └── 12/
                    └── 03/
                        ├── mc-backup-20261203T080000Z.sql.gz.enc
                        └── mc-backup-20261203T080000Z.manifest.json
```

| Prefijo | Exposición | Cifrado | Cabeceras / Reglas de Ciclo de Vida |
|---|---|---|---|
| `public/guide/steps/*` | Lectura pública exclusivamente a través del subdominio **Cloudflare CDN** (escritura restringida al backend con credenciales S3). | TLS en tránsito + cifrado estándar de almacenamiento R2. | `Content-Type: image/webp`, `Cache-Control: public, max-age=31536000, immutable`. |
| `private/backups/postgres/*` | **100% Privado** (bloqueado al público; accesible solo mediante API S3 firmada desde el servidor/worker). | **Doble capa:** cifrado autenticado en origen `AES-256-GCM` antes del `PutObjectCommand` + cifrado nativo en reposo de R2. | Regla de retención automática (`30 días`) para mantenerse siempre muy por debajo de los `10 GB` gratuitos. |
