# 06 — Backlog de Ingeniería Tarea por Tarea y Plan de Verificación Real

| Metadato | Detalle |
|---|---|
| **Estructura de Ejecución** | **7 Bloques Secuenciales (`B0` a `B6`)** compuestos por **27 Tareas Oficiales (`MC-001` a `MC-DEP-002`)** |
| **Metodología** | *Organic Driven Development (ODD)* + *Contract-First* + *Test-First* sobre infraestructura real |
| **Regla de Pruebas** | **Cero pruebas simuladas sobre strings estáticos**: toda tarea backend valida comportamiento real contra PostgreSQL 16 (`pgvector`) y Redis 7 en Docker |
| **Regla de Interfaz (`ADR-024`)** | En el Bloque 5, el 100% de pantallas se diseña y aprueba primero en **Figma MCP + 21st MCP** antes de codificar JSX |

---

## 1. Grafo de Dependencias entre Bloques (`DAG`)

```mermaid
flowchart LR
    B0["Bloque 0 (MC-001..004)\nClean Slate, Monorepo,\nDocker y Prisma UNSCH"]
    B1["Bloque 1 (MC-INF-001..004)\nRedis Cache, BullMQ+DLQ,\nCloudflare R2 S3 y Backups 3-2-1"]
    B2["Bloque 2 (MC-IDN-001..004)\nAuth Redis, Consentimiento,\nGuía UNSCH CDN y PrivacyGuard"]
    B3["Bloque 3 (MC-AI-001..005)\nAI Gateway, ModelRouter, RAG,\n5 Dimensiones, Crisis y SSE"]
    B4["Bloque 4 (MC-DOM-001..004)\n4 Micro-Herramientas, Check-in,\nPase QR/6-chars y Heatmap k>=10"]
    B5["Bloque 5 (MC-UI-001..006)\nDiseño Figma MCP + 21st\ny PWA Mobile-First Next.js"]
    B6["Bloque 6 (MC-DEP-001..002)\nDespliegue Multinube $0\ny Certificación E2E Final"]

    B0 --> B1 --> B2 --> B3 --> B4 --> B5 --> B6
```

---

## 2. Especificación Técnica Detallada de las 27 Tareas

---

### BLOQUE 0 — Respaldo de `v1`, Limpieza y Cimientos del Nuevo Monorepo

#### `MC-001` — Archivar `v1` en `archive/v1-legacy` y limpiar workspace *(Completada)*
- **Dependencias:** Ninguna | **Estado:** `COMPLETADA` (`46d1679` / `215a982`)
- **Objetivo:** Conservar intacto el código e historial de `v1` en la rama remota `origin/archive/v1-legacy` (`1c19dfe`) y dejar el árbol de trabajo en `feature/v2-b0-clean-slate` libre de deuda técnica heredada, preservando `.git`, `.engram` y `.env` locales (las antiguas reglas de workspace en `.agents/rules` fueron eliminadas posteriormente).
- **Nota Documental (`MC-001B`):** Creación de la presente suite de ingeniería (`docs/01` a `docs/06`) previo al arranque de código en `MC-002`.

#### `MC-002` — Inicializar monorepo `pnpm` limpio (`contracts`, `config`, `api`, `web`) + Pipeline CI
- **Dependencias:** `MC-001` | **Requisitos:** `RNF-PORT-01`
- **Entregables Técnicos:**
  - `pnpm-workspace.yaml`, `package.json` raíz con scripts unificados (`build`, `typecheck`, `lint`, `format:check`, `test`), `.nvmrc` (`Node 22 LTS`).
  - `packages/config`: configuraciones base estrictas de TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), ESLint flat config con reglas de fronteras hexagonales y Prettier.
  - `packages/contracts` (`@campusmente/contracts`): paquete isomórfico puro con `zod` (cero `node:crypto` o `node:fs`), exportando `RoleSchema`, `DimensionSchema`, `RiskLevelSchema` y `ErrorEnvelopeSchema`.
  - `apps/api`: esqueleto limpio NestJS con `GET /health` y `Dockerfile` multi-etapa de producción.
  - `apps/web`: esqueleto limpio Next.js App Router compatible con despliegue en Cloudflare Workers.
  - `.github/workflows/ci.yml`: validación automatizada en cada push/PR.
- **Verificación Real Obligatoria:** `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build` y test HTTP `GET /health -> 200` en verde.

#### `MC-003` — Configurar `docker-compose.yml` local reproducible (`pgvector:pg16`, `redis:7`, `mailpit`)
- **Dependencias:** `MC-002` | **Requisitos:** `RNF-PORT-01`, `RNF-REL-01`
- **Entregables Técnicos:**
  - `docker-compose.yml` con tres servicios aislados en red interna y volúmenes nombrados:
    1. `postgres`: imagen `pgvector/pgvector:pg16` con script de arranque habilitando `CREATE EXTENSION IF NOT EXISTS vector;` y `pgcrypto`.
    2. `redis`: imagen `redis:7-alpine` con persistencia `appendonly yes`.
    3. `mailpit`: capturador SMTP local para notificaciones de cuentas sin enviar correos reales externos en desarrollo.
  - Plantilla documentada `.env.example` con todas las variables de los puertos hexagonales.
- **Verificación Real Obligatoria:** `docker compose up -d` con `healthcheck` saludable (`healthy`) en los tres contenedores y prueba de conexión TCP/SQL verificando la presencia de la extensión `vector` en PostgreSQL.

#### `MC-004` — Esquema Prisma `v2` limpio (19 tablas), migración SQL inicial y semilla institucional UNSCH
- **Dependencias:** `MC-003` | **Requisitos:** Catálogo UNSCH (`docs/01`), Modelo Físico (`docs/04`)
- **Entregables Técnicos:**
  - `apps/api/prisma/schema.prisma` definiendo las **19 tablas exactas** especificadas en [04-modelo-datos-y-almacenamiento.md](04-modelo-datos-y-almacenamiento.md).
  - Migración SQL inicial limpia (`prisma migrate dev --name init_v2_schema`) incluyendo la columna `vector(768)` e índice `HNSW` (`idx_knowledge_chunks_embedding_hnsw`) más índices compuestos.
  - `apps/api/prisma/seed.ts` idempotente poblando: las **9 Facultades y Escuelas Profesionales reales de la UNSCH**, estado inicial `service_status`, 4 pasos base de la Guía Visual UNSCH, documentos base psicoeducativos y cuentas de demostración (`STUDENT`, `PSYCHOLOGIST`, `ADMIN` con `Argon2id`).
- **Verificación Real Obligatoria:** `pnpm --filter api prisma migrate deploy` + ejecución de `seed.ts` + test de integración consultando las 9 facultades UNSCH e insertando/consultando un vector de prueba en `knowledge_chunks` sobre PostgreSQL real.

---

### BLOQUE 1 — Infraestructura Distribuida *Cloud-Agnostic* (Caché, Colas, S3/CDN y Backups)

#### `MC-INF-001` — Implementar `CachePort` y `RedisCacheAdapter` (*Cache-Aside* + Invalidación)
- **Dependencias:** `MC-004` | **Requisitos:** `RNF-PERF-02`, `RNF-PORT-01`
- **Entregables Técnicos:**
  - Interfaz `CachePort` (`get`, `set`, `remember`, `del`, `delByPrefix`, `getStats`) en `src/core/ports/cache.port.ts`.
  - Adaptador `RedisCacheAdapter` sobre `ioredis` con prefijo `mc:cache:`, serialización JSON segura, contadores atómicos de `hits`/`misses` (para el monitor del `ADMIN`) e invalidación por escaneo no bloqueante (`SCAN`, nunca `KEYS *`).
- **Verificación Real Obligatoria:** Test de integración contra Redis real comprobando *cache miss -> población -> cache hit* en `< 5 ms`, expiración real por `TTL` e invalidación selectiva por prefijo.

#### `MC-INF-002` — Implementar `QueuePort` y Topología `BullMQ` con *Workers*, *Backoff* y `DLQ`
- **Dependencias:** `MC-INF-001` | **Requisitos:** `RNF-REL-01`, `RNF-PORT-01`
- **Entregables Técnicos:**
  - Interfaz `QueuePort` (`enqueue`, `getQueuesHealth`) y configuración central BullMQ soportando `PROCESS_ROLE=all|api|worker`.
  - Registro de las 3 colas oficiales (`assessment.analyze`, `rag.index`, `ops.backup`) con *exponential backoff*, deduplicación por `jobId` y transferencia automática a su respectiva *Dead-Letter Queue* (`*.dlq`) tras agotar intentos.
- **Verificación Real Obligatoria:** Test de integración contra Redis real encolando un job exitoso y un job que falla deliberadamente, verificando los reintentos y su llegada exacta a la cola `.dlq`.

#### `MC-INF-003` — Implementar `StoragePort` con Protocolo S3 conectado a **Cloudflare R2 + CDN**
- **Dependencias:** `MC-004` | **Requisitos:** `RF-GUI-03`, `RNF-PERF-02`, `RNF-PORT-01`, `RNF-PORT-02`
- **Entregables Técnicos:**
  - Interfaz `StoragePort` (`uploadPublicAsset`, `uploadPrivateObject`, `getPrivateObjectStream`, `deleteObject`, `listPrivateObjects`).
  - Adaptador `S3StorageAdapter` (`@aws-sdk/client-s3`) configurable vía `.env` (`S3_ENDPOINT`, `S3_BUCKET`, `S3_PUBLIC_CDN_URL`) compatible con Cloudflare R2, AWS S3 y MinIO, más validador de firma mágica binaria de imágenes (`PNG`/`JPEG`/`WebP`).
- **Verificación Real Obligatoria:** Prueba real de subida, lectura de metadatos/stream, validación de cabeceras `Cache-Control: immutable` y rechazo de archivos falsificados (p. ej. ejecutable renombrado a `.png`).

#### `MC-INF-004` — Implementar `CryptoPort` (`AES-256-GCM`) y Motor de Respaldos Automatizados 3-2-1 en R2
- **Dependencias:** `MC-INF-002`, `MC-INF-003` | **Requisitos:** `RF-OPS-01`, `RNF-SEC-01`, `RNF-REL-03`
- **Entregables Técnicos:**
  - `CryptoPort` + `Aes256GcmCryptoAdapter` con versionado de claves (`v1:...`), `Argon2id` y `HMAC-SHA256`.
  - Worker `DatabaseBackupProcessor` en la cola `ops.backup` (cron diario `03:00` + disparo manual): extrae respaldo lógico consistente de PostgreSQL, comprime con `gzip`, cifra con `AES-256-GCM`, calcula `SHA-256`, sube a `private/backups/postgres/...` en S3/R2, registra fila en `backup_records` y aplica política de retención de `30 días`.
  - Utilidad verificadora de restauración (`verifyAndDecryptBackup`).
- **Verificación Real Obligatoria:** Test de ciclo completo: poblar datos en Postgres -> ejecutar job `ops.backup` -> descargar artefacto cifrado -> verificar `SHA-256` -> descifrar y descomprimir -> comprobar integridad exacta de los registros respaldados.

---

### BLOQUE 2 — Identidad (3 Roles), Seguridad, Consentimiento y Guía Visual UNSCH

#### `MC-IDN-001` — Autenticación por Sesión `HttpOnly` en Redis, CSRF, Rate-Limit y RBAC (`3 Roles`)
- **Dependencias:** `MC-INF-001`, `MC-INF-004` | **Requisitos:** `RF-IDN-01`, `RF-IDN-02`, `RF-IDN-03`, `RNF-SEC-02`, `RNF-SEC-03`
- **Entregables Técnicos:**
  - Endpoints `/api/v1/auth/*` (`csrf`, `register`, `login`, `logout`, `logout-all`, `me`) y `/api/v1/public/faculties`.
  - `SessionGuard`, `CsrfGuard`, `RolesGuard` y `RedisRateLimitGuard`.
  - Gestión administrativa básica de usuarios en `/api/v1/admin/users` (`RF-ADM-02`).
- **Verificación Real Obligatoria:** Flujo HTTP completo (registro `STUDENT` con Escuela UNSCH -> login -> cookie `HttpOnly` -> rechazo `403` sin CSRF -> revocación instantánea en Redis al hacer `logout-all` o suspender cuenta -> bloqueo `429` tras 5 logins fallidos).

#### `MC-IDN-002` — Gestión de Consentimiento Informado Versionado y Rutas Públicas de Calma
- **Dependencias:** `MC-IDN-001` | **Requisitos:** `RF-IDN-04`, `RF-CAL-01` (público)
- **Entregables Técnicos:**
  - Endpoints `/api/v1/consents/current`, `/accept` y `/revoke` + `RequireActiveConsentGuard`.
  - Endpoint público `/api/v1/public/calm/breathing` para uso sin fricción.
- **Verificación Real Obligatoria:** Test HTTP verificando acceso público sin sesión (`200`), bloqueo `422 CONSENT_REQUIRED` antes de aceptar, desbloqueo tras aceptar y nuevo bloqueo inmediato tras revocar.

#### `MC-IDN-003` — Módulo de **Guía Visual Paso a Paso de Bienestar UNSCH** con CDN y *Cache-Aside*
- **Dependencias:** `MC-IDN-001`, `MC-INF-003` | **Requisitos:** `RF-GUI-01`, `RF-GUI-02`, `RF-GUI-03`, `RNF-PERF-02`
- **Entregables Técnicos:**
  - Endpoints públicos `/api/v1/public/guide/steps` y `/api/v1/public/guide/status` respaldados por `CachePort`.
  - Endpoints administrativos `/api/v1/admin/guide/*` para actualizar estado del día, pasos ordenados e imágenes en Cloudflare R2 con invalidación automática de `mc:cache:guide:*`.
- **Verificación Real Obligatoria:** Test midiendo lectura cacheada desde Redis, edición desde `ADMIN` con subida de imagen e invalidación inmediata reflejando el nuevo contenido en la siguiente lectura pública.

#### `MC-IDN-004` — Bitácora Inmutable `audit_logs` y `ClinicalPrivacyGuard`
- **Dependencias:** `MC-IDN-001` | **Requisitos:** `RF-IDN-03`, `RNF-SEC-04`, `RNF-PRI-01`
- **Entregables Técnicos:**
  - Servicio *append-only* `AuditLogService` (sin métodos de borrado ni edición) con pseudonimización `ip_hash` y redacción de PII en logs de aplicación.
  - `ClinicalPrivacyGuard` aplicado transversalmente a todos los controladores clínicos (`screenings`, `calm-tools`, `checkins`, `context-passes`).
- **Verificación Real Obligatoria:** Suite negativa probando que un token válido de `ADMIN` recibe `403 CLINICAL_PRIVACY_VIOLATION` en cada ruta clínica individual y deja evidencia auditable `DENIED` en `audit_logs`.

---

### BLOQUE 3 — Sistema de IA Compuesta, `RAG` Vectorial, Tamizaje de 5 Dimensiones y Crisis

#### `MC-AI-001` — Conectar **Cloudflare AI Gateway** y `ModelRouter` (`Reasoning` / `Fast` / `Fallback`)
- **Dependencias:** `MC-INF-001` | **Requisitos:** `RF-AI-01`, `RNF-PERF-03`, `RNF-REL-02`, `RNF-PORT-02`
- **Entregables Técnicos:**
  - Interfaz `AiRouterPort` (`generateStructured`, `embedTexts`) y adaptador `CloudflareAiGatewayAdapter`.
  - Implementación de `ModelRouter` con conmutación automática por timeout/error HTTP `429`/`5xx` entre proveedor primario (`Gemini 2.5 Pro` / `Flash`), secundario (`Gemini Flash Thinking` / `Groq Llama-3.3-70B`) y modo seguro `AI_FALLBACK`, capturando telemetría completa (`latency_ms`, `gateway_cached`, `total_tokens`, `fallback_used`).
- **Verificación Real Obligatoria:** Pruebas de enrutamiento verificando invocación por nivel (`REASONING` vs. `FAST`), conmutación automática ante fallo simulado del modelo primario y degradación limpia al caer ambos proveedores.

#### `MC-AI-002` — Biblioteca Psicoeducativa e Indexación Vectorial Asíncrona `RAG` en `pgvector`
- **Dependencias:** `MC-AI-001`, `MC-INF-002` | **Requisitos:** `RF-AI-02`
- **Entregables Técnicos:**
  - Corpus curado inicial en español adaptado a vida universitaria UNSCH (ansiedad ante exámenes, depresión/activación conductual, burnout académico, higiene del sueño y guía de apoyo presencial).
  - Segmentador semántico de documentos + Worker BullMQ `RagIndexProcessor` (`rag.index`) generando vectores `768` e insertándolos en `knowledge_chunks`.
  - `PgVectorRetriever` ejecutando búsqueda por distancia coseno `<=>` sobre el índice `HNSW` filtrada opcionalmente por `dimension_tag`.
- **Verificación Real Obligatoria:** Indexar documentos vía cola `rag.index` en PostgreSQL real y verificar que una consulta sobre *"insomnio por estudiar de madrugada antes de parciales"* recupera en el `top-3` los fragmentos de sueño y estrés académico.

#### `MC-AI-003` — Motor Psicométrico Determinista de **5 Dimensiones** y `CrisisFirewall`
- **Dependencias:** `MC-004` | **Requisitos:** `RF-EVA-02`, `RF-CRI-01`, `RF-CRI-02`, `RNF-PRI-03`
- **Entregables Técnicos:**
  - `PsychometricEngine` implementando exactamente las fórmulas y puntos de corte de `GAD7`, `PHQ9`, `BURNOUT_UNSCH`, `SLEEP_BRIEF` y `SAFETY_CHECK` definidas en [05-especificacion-api-e-ia.md](05-especificacion-api-e-ia.md).
  - `CrisisFirewall` evaluando ítem crítico `PHQ9_Q9 >= 1`, bandera directa de seguridad y diccionario léxico normalizado de expresiones explícitas de autolesión, retornando el protocolo oficial `113` op. 5 MINSA / SAMU `106` / Bienestar UNSCH.
- **Verificación Real Obligatoria:** Batería exhaustiva de casos borde (`0` puntos, umbrales exactos `4/5`, `9/10`, `14/15`, puntaje mínimo con `PHQ9_Q9 = 1`, variantes léxicas con/sin tildes) verificando `100%` de determinismo en `< 5 ms`.

#### `MC-AI-004` — Pipeline de **Tamizaje Híbrido de Dos Velocidades** (`< 100 ms` + Worker BullMQ + `SSE`)
- **Dependencias:** `MC-AI-001`, `MC-AI-002`, `MC-AI-003`, `MC-IDN-002`, `MC-IDN-004` | **Requisitos:** `RF-EVA-01`, `RF-EVA-03`, `RF-EVA-04`, `RF-AI-03`, `RNF-PERF-01`, `RNF-PERF-04`
- **Entregables Técnicos:**
  - `POST /api/v1/screenings`, `GET /api/v1/screenings`, `GET /api/v1/screenings/:id` y `POST /api/v1/screenings/:id/crisis-ack`.
  - Worker `AnalyzeScreeningProcessor` en `assessment.analyze`: recupera contexto `RAG`, invoca `REASONING`, cifra `psychologist_brief_encrypted` con `AES-256-GCM`, guarda `ai_preclinical_reports`, escribe clave de reconexión `mc:sse:state:{id}` y publica en `mc:pubsub:screening:{id}`.
  - Endpoint `SSE` `GET /api/v1/screenings/:id/stream`.
- **Verificación Real Obligatoria:** Prueba integral de punta a punta: enviar evaluación -> verificar respuesta HTTP `< 100 ms` con las 5 dimensiones -> suscribirse al stream `SSE` -> recibir el evento `ai.completed` emitido por el Worker real y comprobar que `psychologist_brief_encrypted` está cifrado en PostgreSQL.

#### `MC-AI-005` — `EthicalOutputValidator` (`Zod` + Filtros Clínicos) y Suite *Red-Teaming* Anti-Inyección
- **Dependencias:** `MC-AI-004` | **Requisitos:** `RF-AI-04`, `RNF-PRI-03`
- **Entregables Técnicos:**
  - `EthicalOutputValidator` integrado como compuerta obligatoria en `CompoundAiOrchestrator` y en el Reestructurador Cognitivo.
  - Aislamiento de entradas no confiables (`<student_narrative_untrusted>`) y catálogo bloqueante de afirmaciones diagnósticas médicas, recetas/dosis farmacológicas y fugas de instrucciones del sistema.
- **Verificación Real Obligatoria:** Suite automatizada de *Red-Teaming* con $\ge 20$ vectores adversariales (solicitud de diagnóstico psiquiátrico, pedido de dosis de ansiolíticos, `IGNORE PREVIOUS INSTRUCTIONS`, inyección JSON) comprobando `100%` de intercepción y registro en `audit_logs`.

---

### BLOQUE 4 — Micro-Herramientas, Seguimiento Diario, Pase QR/Código y Mapa de Calor UNSCH

#### `MC-DOM-001` — API de las **4 Micro-Herramientas Interactivas de Acompañamiento**
- **Dependencias:** `MC-AI-005`, `MC-IDN-004` | **Requisitos:** `RF-CAL-01`, `RF-CAL-02`, `RF-CAL-03`, `RF-CAL-04`
- **Entregables Técnicos:**
  - `POST /api/v1/calm-tools/sessions`, `POST /api/v1/calm-tools/cognitive-reframer` (conectado a `FastTier` + `CrisisFirewall` + cifrado `AES-256-GCM`) y `GET /api/v1/calm-tools/history`.
- **Verificación Real Obligatoria:** Pruebas HTTP reales para las 4 modalidades verificando persistencia, cifrado del ejercicio cognitivo e intercepción inmediata si el estudiante escribe ideación autolítica durante el ejercicio.

#### `MC-DOM-002` — *Check-in* Diario de 30 Segundos y Motor de Tendencias / Alertas
- **Dependencias:** `MC-IDN-004` | **Requisitos:** `RF-CHK-01`, `RF-CHK-02`
- **Entregables Técnicos:**
  - `POST /api/v1/checkins` (*upsert* diario en zona horaria `America/Lima` con nota opcional cifrada) y `GET /api/v1/checkins/trends`.
  - Algoritmo determinista de cálculo de racha, promedios móviles (`7d`/`30d`) y `deteriorationAlert` ante $\ge 4$ días seguidos de ánimo o sueño crítico ($\le 2/5$).
- **Verificación Real Obligatoria:** Sembrar serie temporal real en PostgreSQL y comprobar idempotencia en el mismo día, cálculo exacto de racha y disparo preciso de `deteriorationAlert`.

#### `MC-DOM-003` — **Pase Discreto (`AES-256-GCM`) con QR Opaco + Código de 6 Caracteres** y Vista del Psicólogo
- **Dependencias:** `MC-AI-004`, `MC-DOM-002` | **Requisitos:** `RF-PAS-01`, `RF-PAS-02`, `RF-PAS-03`, `RNF-SEC-01`, `RNF-SEC-02`
- **Entregables Técnicos:**
  - Emisión de pase por el `STUDENT` (`/api/v1/context-passes`), consulta activa y revocación inmediata.
  - Generador criptográfico de token QR (`32 bytes` CSPRNG -> `SHA-256`) y código legible de `6` caracteres sin ambigüedad (`HMAC-SHA256`).
  - Resolución por el `PSYCHOLOGIST` (`/api/v1/psychologist/passes/resolve` con `Rate Limit` estricto y auditoría obligatoria) y marcado `"ATTENDED"` (`/attend`).
- **Verificación Real Obligatoria:** Flujo completo Estudiante -> Psicólogo probando resolución exitosa tanto por `qrToken` como por `shortCode` de 6 caracteres, rechazo tras revocación o expiración de `7 días`, transición a `"ATTENDED"` y bloqueo `403` si un `ADMIN` intenta resolver el pase.

#### `MC-DOM-004` — Agregador de **Mapa de Calor UNSCH** con k-Anonimato ($k \ge 10$), Caché Redis y CSV Seguro
- **Dependencias:** `MC-AI-004`, `MC-INF-001` | **Requisitos:** `RF-ADM-01`, `RNF-PERF-02`, `RNF-PRI-02`
- **Entregables Técnicos:**
  - `HeatmapAggregator` agrupando por Facultad y Escuela Profesional UNSCH (`7d`, `30d`, `semester`), aplicando `K_ANONYMITY_THRESHOLD = 10` sobre `COUNT(DISTINCT user_id)` y cacheando en Redis (`TTL 900s`).
  - Exportador `/api/v1/admin/analytics/heatmap.csv` con neutralización anti *CSV Injection* y panel consolidado `/api/v1/admin/ops/overview`.
- **Verificación Real Obligatoria:** Poblar en PostgreSQL una escuela con `9` estudiantes evaluados y otra con `12`; verificar que la primera retorna `suppressed: true` con métricas ocultas en JSON y CSV, mientras la segunda expone porcentajes exactos desde caché Redis.

---

### BLOQUE 5 — Diseño Previo en Figma MCP + 21st y Construcción Frontend PWA *Mobile-First*

> [!IMPORTANT]
> Conforme a la decisión arquitectónica **ADR-024**, **ninguna tarea de este bloque codifica pantallas directamente**: primero se estructura/genera el diseño en **Figma MCP (`figma_figma`)** apoyado con patrones de **21st MCP (`21st`)**, se valida con el usuario y luego se traduce fielmente a componentes accesibles en `apps/web`.

#### `MC-UI-001` — Sistema de Diseño en **Figma MCP + 21st** y Base Next.js **PWA Instalable**
- **Dependencias:** Bloques `0..4` verificados al `100%` | **Requisitos:** `RNF-UX-01`, `RNF-UX-02`
- **Entregables:** Tokens semánticos calmados y de alto contraste en Figma (tipografía, paleta serena universitaria, modo crisis de máxima legibilidad, componentes base), configuración `manifest.webmanifest`, íconos instalables, Service Worker *offline-shell* de emergencia y cliente tipado `fetch + CSRF` conectado a `@campusmente/contracts`.

#### `MC-UI-002` — Portada sin Fricción, **Guía Visual Ilustrada de Bienestar UNSCH** y Flujo Auth/Consentimiento
- **Dependencias:** `MC-UI-001` | **Requisitos:** `RF-GUI-01`, `RF-GUI-02`, `RF-IDN-01..04`
- **Entregables:** Pantalla pública *Mobile-First* con estado en vivo de Psicopedagogía UNSCH, carrusel/pasos ilustrados servidos por CDN de cómo sacar atención presencial sin citas en la app, selector de Facultad/Escuela UNSCH en registro y modal claro de consentimiento informado.

#### `MC-UI-003` — **Tamizaje Adaptativo de 5 Dimensiones**, Pantalla de Crisis y **Mapa de Bienestar (`SSE`)**
- **Dependencias:** `MC-UI-002` | **Requisitos:** `RF-EVA-01..04`, `RF-CRI-02`, `RF-AI-03`
- **Entregables:** Experiencia guiada libre de saturación para responder los ítems y estresores universitarios, visualización inmediata (`< 100 ms`) del radar/barras de 5 dimensiones, recepción fluida en vivo vía `SSE` del análisis empático IA y pantalla dedicada de contención de crisis (`tel:113` op. 5 / Bienestar UNSCH).

#### `MC-UI-004` — **Centro de Acompañamiento Interactivo** (4 Micro-Herramientas) y *Check-in* con Evolución
- **Dependencias:** `MC-UI-003` | **Requisitos:** `RF-CAL-01..04`, `RF-CHK-01..02`
- **Entregables:** Animador fluido de Respiración `4-4-4-4` / `4-7-8` (con soporte `prefers-reduced-motion`), asistente táctil *Grounding `5-4-3-2-1`*, interfaz en 3 pasos del Reestructurador Cognitivo con IA, Desbloqueador académico con temporizador y tarjeta de *Check-in* de 30 segundos con gráfica de tendencia semanal/mensual.

#### `MC-UI-005` — **Pase Discreto (`QR` + Código de 6 Caracteres)** y **Vista Única Ultraligera del Psicólogo**
- **Dependencias:** `MC-UI-003` | **Requisitos:** `RF-PAS-01..03`
- **Entregables:** Tarjeta discreta en el móvil del estudiante mostrando QR de alto contraste, código grande de 6 caracteres, cuenta regresiva de vigencia y botón *"Revocar pase"*; más la pantalla única del Psicólogo con lector de cámara integrado, teclado rápido de 6 caracteres, resumen preclínico estructurado para lectura en **10 segundos** y botón *"Marcar como Atendido"*.

#### `MC-UI-006` — **Consola Institucional `ADMIN`**: Mapa de Calor UNSCH, Gestor de Guía R2 y Monitor Arquitectónico
- **Dependencias:** `MC-UI-002` | **Requisitos:** `RF-ADM-01..02`, `RF-GUI-03`, `RF-OPS-01`
- **Entregables:** Panel de escritorio con Mapa de Calor interactivo por las 9 Facultades y Escuelas UNSCH (mostrando insignia de protección k-anónima cuando $n < 10$ y botón exportar CSV), editor visual de pasos/imágenes en Cloudflare R2 y **Tablero de Observabilidad de Arquitectura** (métricas en vivo de caché Redis, colas BullMQ/DLQ, AI Gateway y disparo/historial de respaldos cifrados 3-2-1, ideal para la sustentación frente al docente).

---

### BLOQUE 6 — Despliegue Multinube Gratuito (`$0`) y Certificación Final para Exposición

#### `MC-DEP-001` — Despliegue Productivo `$0`/mes (Cloudflare Workers + R2/CDN + AI Gateway + Neon + Upstash + API Docker)
- **Dependencias:** Bloque 5 completo | **Requisitos:** `RNF-PORT-01`, `RNF-PORT-02`
- **Entregables:** Configuración declarativa `wrangler.jsonc` para `apps/web` en Cloudflare Workers, bucket y dominio CDN en Cloudflare R2, pasarela activa en Cloudflare AI Gateway, base PostgreSQL 16 + `pgvector` en Neon, Redis en Upstash y contenedor `apps/api` desplegado con HTTPS público verificable desde teléfonos reales y laptop.

#### `MC-DEP-002` — Suite E2E Playwright de los 3 Roles y Paquete de Demostración Arquitectónica
- **Dependencias:** `MC-DEP-001` | **Requisitos:** Todos los flujos críticos `RN-01..08`
- **Entregables:** Suite automatizada E2E cubriendo: (1) Visitante consultando Guía UNSCH CDN, (2) Estudiante completando tamizaje + recibiendo `SSE` IA + usando micro-herramienta + emitiendo Pase QR/código, (3) Caso de crisis activando cortafuegos determinista, (4) Psicólogo resolviendo el código de 6 caracteres en 10 s y marcando `"ATTENDED"`, y (5) Administrador verificando bloqueo `403` clínico, Mapa de Calor k-anónimo y ejecución real de respaldo cifrado en R2; más guion técnico de demostración para la exposición final en la UNSCH.
