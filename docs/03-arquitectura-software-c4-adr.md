# 03 — Arquitectura de Software: Vistas C4, Sistemas Distribuidos y ADRs

| Metadato | Detalle |
|---|---|
| **Modelo de Documentación** | Modelo C4 (Simon Brown) + ISO/IEC/IEEE 42010 + Registro de ADRs (Michael Nygard) |
| **Estilo Arquitectónico** | **Monolito Modular Hexagonal (*Ports & Adapters*)** + **Event-Driven Two-Speed Architecture** + **Compound AI System** |
| **Portabilidad** | *100% Cloud-Agnostic* (Cloudflare / Neon / Upstash hoy a `$0`/mes $\leftrightarrow$ AWS / Azure / Servidores UNSCH vía `.env`) |

---

## 1. Síntesis Ejecutiva de la Arquitectura

Un sistema universitario de detección temprana psicológica con IA enfrenta una tensión arquitectónica fundamental: **la seguridad clínica exige respuestas deterministas e instantáneas (`< 100 ms`), mientras que la comprensión contextual con modelos de lenguaje de alto razonamiento es intrínsecamente lenta (`3 a 8 s`), probabilística y sujeta a límites de cuota o fallos de red**.

Para resolver este problema con nivel de ingeniería de producción, **MenteClara UNSCH (`v2`)** adopta una arquitectura híbrida compuesta por tres pilares:

1. **Arquitectura Hexagonal (*Ports & Adapters*) *Cloud-Agnostic*:** El núcleo de dominio y casos de uso en `apps/api` no conoce proveedores de nube. Se comunica exclusivamente mediante puertos tipados (`CachePort`, `QueuePort`, `StoragePort`, `AiRouterPort`, `CryptoPort`). Cambiar de Cloudflare R2 a Amazon S3 o MinIO local, o de Upstash Redis a AWS ElastiCache, requiere únicamente modificar variables de entorno.
2. **Arquitectura Orientada a Eventos de Dos Velocidades (*Two-Speed Plane*):**
   - **Plano Síncrono (`< 100 ms`):** Evalúa con exactitud matemática las 5 dimensiones psicométricas, ejecuta el cortafuegos determinista de crisis aguda, sirve contenido institucional desde caché Redis/CDN y responde de inmediato al usuario.
   - **Plano Asíncrono (`BullMQ` + `Redis Pub/Sub` + `SSE`):** Procesa en segundo plano tareas intensivas o externas (razonamiento clínico-contextual IA + búsqueda vectorial `RAG`, indexación de documentos en `pgvector` y respaldos cifrados 3-2-1 hacia almacenamiento S3/R2), empujando resultados en vivo al cliente mediante *Server-Sent Events*.
3. **Arquitectura de IA Compuesta (*Compound AI System*):** Reemplaza el antipatrón de *"llamar directamente a un LLM desde el controlador"* por una tubería gobernada: **Motor Determinista -> Recuperación Semántica `RAG` (`pgvector`) -> `Cloudflare AI Gateway` -> `ModelRouter` (`Reasoning` vs. `Fast` con *fallback*) -> Validador Estructural (`Zod`) y Filtro Ético Clínico**.

---

## 2. Vistas Arquitectónicas C4

### 2.1 Nivel C1 — Diagrama de Contexto del Sistema

```mermaid
flowchart TB
    est["Estudiante UNSCH\n(Smartphone Android/iOS - PWA)"]
    psi["Psicólogo Bienestar UNSCH\n(PC Consultorio / Tablet)"]
    adm["Administrador OGBU / TI\n(Laptop / PC Escritorio)"]

    mc["Sistema MenteClara UNSCH v2\n(Detección Temprana, Acompañamiento\ny Puente Preclínico con IA Compuesta)"]

    ai["Proveedores LLM vía AI Gateway\n(Google Gemini 2.5 Pro/Flash\n+ Groq Llama-3.3-70B Fallback)"]
    obj["Almacenamiento S3 + CDN Global\n(Cloudflare R2: Imágenes Guía UNSCH\ny Respaldos Cifrados Off-Site)"]
    emg["Canales Oficiales de Emergencia\n(Línea 113 Op. 5 MINSA 24/7,\nSAMU 106 y Psicopedagogía UNSCH)"]

    est -- "Consulta Guía UNSCH, realiza tamizaje,\nusa micro-herramientas y genera Pase QR" --> mc
    psi -- "Escanea QR o ingresa código de 6 chars\ny lee contexto preclínico en 10 s" --> mc
    adm -- "Consulta Mapa de Calor k-anónimo,\nedita Guía UNSCH y supervisa colas/backups" --> mc

    mc -- "Inferencia estructurada y embeddings\ncon caché, métricas y fallback" --> ai
    mc -- "Sube ilustraciones públicas CDN y\nrespaldos privados AES-256-GCM (API S3)" --> obj
    est -. "Derivación telefónica/presencial inmediata\nante detección determinista de crisis" .-> emg
```

---

### 2.2 Nivel C2 — Diagrama de Contenedores

```mermaid
flowchart TB
    subgraph Clientes["Dispositivos de Usuario"]
        pwa["PWA Mobile-First / Web\n(Next.js App Router + Service Worker)"]
    end

    subgraph Borde["Plano Edge y Entrega de Contenido (Cloudflare)"]
        cdn["Cloudflare CDN + WAF\n(TLS 1.3, DDoS, Cache Estático)"]
        webWorker["Cloudflare Workers (Frontend)\n(Next.js App / Assets Edge)"]
        r2["Cloudflare R2 (Compatible S3)\n• public/guide/* (Imágenes CDN)\n• private/backups/* (Backups .enc)"]
        aigw["Cloudflare AI Gateway\n(AI Cache, Rate Limit, Logs, Fallback)"]
    end

    subgraph Backend["Plano de Aplicación y Procesamiento (Contenedores Docker)"]
        api["API Core Transaccional (NestJS)\n• REST JSON + Stream SSE\n• Motor 5 Dimensiones + Crisis (<100 ms)\n• RBAC + ClinicalPrivacyGuard"]
        worker["Worker Asíncrono (BullMQ / NestJS)\n• Cola assessment.analyze (IA + RAG)\n• Cola rag.index (Embeddings)\n• Cola ops.backup (3-2-1 Cifrado)"]
    end

    subgraph Datos["Plano de Datos, Vectores y Mensajería"]
        pg[("PostgreSQL 16 + pgvector\n• 19 Tablas Relacionales\n• Índice HNSW vector(768)")]
        redis[("Redis 7\n• Sesiones HttpOnly\n• Cache-Aside (Guía, Heatmap)\n• Colas BullMQ + DLQ\n• Pub/Sub para SSE")]
    end

    subgraph Modelos["Modelos Externos ($0 Free Tier)"]
        gemini["Google AI Studio\n(Gemini 2.5 Pro / Flash / Embeddings)"]
        groq["Groq Cloud\n(Llama-3.3-70B Fallback Rápido)"]
    end

    pwa -- "HTTPS" --> cdn
    cdn --> webWorker
    cdn -- "Imágenes Guía (<50 ms)" --> r2
    pwa -- "REST + Cookies HttpOnly + SSE" --> api

    api -- "Prisma SQL + pgvector" --> pg
    api -- "Cache-Aside, Sesiones,\nEncolar Jobs y Suscripción SSE" --> redis
    api -- "SDK S3 (Subida imágenes Guía)" --> r2
    api -- "FastTier (Reestructurador 3 pasos)" --> aigw

    worker -- "Consume Jobs + Reintentos + DLQ\n+ Publica evento SSE" --> redis
    worker -- "Lee/Escribe reportes IA,\nvectores RAG y metadatos backup" --> pg
    worker -- "ReasoningTier + Embeddings" --> aigw
    worker -- "SDK S3 (Sube Backup AES-256-GCM)" --> r2

    aigw --> gemini
    aigw -. "Fallback automático" .-> groq
```

> [!TIP]
> **Modo Dual de Ejecución del Worker (`PROCESS_ROLE`):** El backend soporta `PROCESS_ROLE=all` (ejecuta API HTTP y consumidores BullMQ dentro del mismo contenedor para operar con `$0` de RAM en capas gratuitas como Render Free) y `PROCESS_ROLE=api` / `PROCESS_ROLE=worker` (separa físicamente el clúster web de los consumidores pesados en AWS ECS o Kubernetes sin tocar una sola línea de código).

---

### 2.3 Nivel C3 — Diagrama de Componentes Hexagonal (`apps/api`)

```mermaid
flowchart LR
    subgraph Entrada["Adaptadores Primarios (Driving)"]
        ctrlPub["PublicGuideController"]
        ctrlAuth["Auth & ConsentController"]
        ctrlScr["ScreeningController + SseController"]
        ctrlCalm["CalmTools & CheckinController"]
        ctrlPass["ContextPassController (Student/Psych)"]
        ctrlAdm["AdminAnalytics & OpsController"]
        bullConsumers["BullMQ Processors\n(Analyze / RagIndex / Backup)"]
    end

    subgraph Seguridad["Pipeline Transversal"]
        guards["SessionGuard -> CsrfGuard\n-> RolesGuard -> ClinicalPrivacyGuard"]
    end

    subgraph Dominio["Núcleo de Aplicación y Dominio Puro (0% SDKs Cloud)"]
        engScore["PsychometricEngine\n(5 Dimensiones Deterministas)"]
        engCrisis["CrisisFirewall\n(Ítem Crítico + Léxico)"]
        srvAi["CompoundAiOrchestrator\n(RAG + Prompting + EthicalValidator)"]
        srvPass["ContextPassService\n(QR Opaco + ShortCode 6 + Snapshot)"]
        srvHeat["HeatmapAggregator\n(k-Anonimato >= 10 + Sanitizer CSV)"]
        ports["Puertos Explícitos:\nCachePort | QueuePort | StoragePort\nAiRouterPort | CryptoPort"]
    end

    subgraph Salida["Adaptadores Secundarios (Driven)"]
        adpPrisma["PrismaRepositories + PgVectorStore"]
        adpRedis["RedisCacheAdapter + BullMqAdapter"]
        adpS3["S3StorageAdapter (@aws-sdk/client-s3)"]
        adpAi["CloudflareAiGatewayAdapter"]
        adpCrypto["Aes256Gcm + Argon2id Adapter"]
    end

    Entrada --> guards --> Dominio
    bullConsumers --> Dominio
    ports --> adpPrisma
    ports --> adpRedis
    ports --> adpS3
    ports --> adpAi
    ports --> adpCrypto
```

---

## 3. Dinámica del Flujo Estrella: Tamizaje Híbrido de Dos Velocidades

El siguiente diagrama de secuencia muestra por qué el sistema nunca se congela esperando a un modelo de IA ni arriesga la seguridad del estudiante:

```mermaid
sequenceDiagram
    autonumber
    actor Est as Estudiante (PWA)
    participant API as NestJS API (Síncrono)
    participant DB as PostgreSQL + pgvector
    participant Redis as Redis (BullMQ + Pub/Sub)
    participant Wkr as Worker IA (Asíncrono)
    participant GW as Cloudflare AI Gateway

    Est->>API: POST /api/v1/screenings (25 ítems + estresores + relato)
    Note over API: 1. Valida Zod + Consentimiento<br/>2. PsychometricEngine calcula 5 dimensiones<br/>3. CrisisFirewall verifica riesgo agudo (< 15 ms)
    API->>DB: Transacción: guarda screening + answers + 5 dimension_scores
    alt Riesgo Agudo Detectado (CRISIS_LOCKED)
        API-->>Est: 201 Created (< 80 ms) -> Estado CRISIS + Protocolo 113 MINSA / UNSCH
    else Riesgo Mínimo / Leve / Moderado / Alto
        API->>Redis: Encola job assessment.analyze (screeningId)
        API-->>Est: 201 Created (< 95 ms) -> Mapa 5 Dimensiones + aiStatus: "PROCESSING"
        Est->>API: GET /api/v1/screenings/{id}/stream (Abre conexión SSE)
        Redis->>Wkr: Entrega job assessment.analyze
        Wkr->>DB: Consulta HNSW top-4 chunks psicoeducativos (RAG pgvector)
        Wkr->>GW: Invoca Tier REASONING (Gemini 2.5 Pro) con JSON Schema estricto
        GW-->>Wkr: JSON estructurado (Resumen Estudiante + Brief Psicólogo)
        Note over Wkr: EthicalOutputValidator verifica 0 diagnósticos y 0 fármacos<br/>Cifra psychologist_brief con AES-256-GCM
        Wkr->>DB: Guarda ai_preclinical_reports y actualiza status = AI_COMPLETED
        Wkr->>Redis: PUBLISH sse:screening:{id} (evento completado + caché reconexión)
        Redis-->>API: Notificación Pub/Sub
        API-->>Est: Evento SSE "ai.completed" -> Renderiza análisis empático y herramientas
    end
```

---

## 4. Diseño de Subsistemas Críticos de Arquitectura

### 4.1 Estrategia de Caché Multinivel (3 Capas)

| Nivel | Ubicación | Qué almacena | Política de TTL e Invalidación | Beneficio Medible |
|---|---|---|---|---|
| **L1 — Edge CDN** | Red global de Cloudflare (`275+` ciudades, incluido nodo Lima) | Bundle estático PWA Next.js e ilustraciones WebP de la Guía UNSCH (`public/guide/steps/*`). | `Cache-Control: public, max-age=31536000, immutable` usando hash de contenido en el nombre de archivo. | Descarga en `< 50 ms` y `$0` de ancho de banda de salida en R2. |
| **L2 — Caché de Aplicación** | Redis (`RedisCacheAdapter` — patrón *Cache-Aside*) | Pasos publicados de Guía UNSCH (`3600 s`), Estado de atención hoy (`300 s`) y Mapa de Calor por Facultad/Escuela (`900 s`). | Invalidación explícita inmediata (`delByPrefix`) cuando el `ADMIN` edita la guía o cuando se recalcula una ventana. | Reduce latencia de lecturas repetidas de `~45 ms` (SQL agregado) a `< 5 ms`. |
| **L3 — Caché Semántica / Exacta IA** | **Cloudflare AI Gateway** | Embeddings de consultas recurrentes y respuestas deterministas de bajo nivel de temperatura. | Caché en pasarela (`TTL 3600 s` para embeddings idénticos). | Ahorra cuota diaria de tokens gratuitos y reduce latencia IA a `< 120 ms` en *cache hit*. |

---

### 4.2 Topología de Colas Asíncronas, *Backoff* y *Dead-Letter Queues* (`BullMQ`)

Para evitar cuellos de botella en el servidor web y absorber caídas transitorias de APIs externas:

| Cola Principal | Productor | Consumidor | Política de Reintentos | Cola de Fallos Definitivos (DLQ) | Garantía de Idempotencia |
|---|---|---|---|---|---|
| `assessment.analyze` | `POST /screenings` | `AnalyzeScreeningProcessor` | `3` intentos, *backoff* exponencial base `2000 ms` | `assessment.analyze.dlq` + activación automática de `AI_FALLBACK` | Clave única `jobId = analyze:{screeningId}` y `UNIQUE(screening_id)` en `ai_preclinical_reports`. |
| `rag.index` | Semilla / Admin Docs | `RagIndexProcessor` | `3` intentos, *backoff* exponencial base `3000 ms` | `rag.index.dlq` + estado `index_status = FAILED` | Compara `checksum_sha256` del documento antes de re-vectorizar y reemplaza chunks en transacción. |
| `ops.backup` | Cron `03:00` / Admin | `DatabaseBackupProcessor` | `2` intentos, *backoff* exponencial base `10000 ms` | `ops.backup.dlq` + alerta en consola `ADMIN` | Nombre determinista por marca temporal UTC y registro auditable en `backup_records`. |

---

### 4.3 Estrategia de Respaldos Automatizados 3-2-1 Cifrados

Siguiendo la regla industrial **3-2-1** (datos primarios en PostgreSQL, artefacto comprimido y cifrado en almacenamiento de objetos independiente S3/Cloudflare R2 en otra infraestructura física, más capacidad de descarga local verificada):

1. **Extracción consistente:** El worker `ops.backup` exporta de forma transaccional las tablas del esquema en un stream determinista.
2. **Compresión:** Se comprime en vuelo con `gzip` nivel `6` para minimizar uso de los `10 GB` gratuitos de R2.
3. **Cifrado autenticado antes de salir del servidor (*Client-Side Encryption*):** El archivo comprimido se cifra con `AES-256-GCM` usando una clave dedicada `BACKUP_ENCRYPTION_KEY_V1` distinta de la clave de base de datos; incluso si alguien obtuviera credenciales de lectura del bucket S3/R2, los respaldos son criptográficamente indescifrables.
4. **Verificación y Retención:** Se calcula `SHA-256` del artefacto cifrado, se sube a `private/backups/postgres/YYYY/MM/DD/`, se persiste el manifiesto en `backup_records` y se purgan respaldos con antigüedad $> 30\text{ días}$.

---

### 4.4 Estructura Limpia del Monorepo (`pnpm workspaces`)

```text
CampusMentev2/
├── apps/
│   ├── api/                        # Backend NestJS Hexagonal + Workers BullMQ + Prisma
│   │   ├── prisma/                 # schema.prisma + migrations/ + seed.ts (Catálogo UNSCH + Guías RAG)
│   │   └── src/
│   │       ├── core/               # Puertos transversales (CachePort, QueuePort, StoragePort, AiRouterPort, CryptoPort)
│   │       ├── infrastructure/     # Adaptadores concretos (Redis, BullMQ, S3/R2, Cloudflare AI GW, AES-256-GCM)
│   │       └── modules/            # Módulos de dominio aislados:
│   │           ├── identity/       # Auth, Sesiones Redis, CSRF, Consentimientos, RBAC
│   │           ├── guide/          # Guía Visual Bienestar UNSCH + Estado + R2/CDN
│   │           ├── screening/      # Motor 5 Dimensiones + Cortafuegos Crisis + SSE
│   │           ├── ai-engine/      # RAG pgvector + Orquestador Compound AI + Validador Ético
│   │           ├── calm-tools/     # 4 Micro-herramientas interactivas
│   │           ├── checkins/       # Check-in diario de 30 s + Motor de tendencias
│   │           ├── context-pass/   # Pase QR opaco + Código 6 chars + Vista Psicólogo
│   │           ├── analytics/      # Mapa de Calor UNSCH (k >= 10) + Exportador CSV seguro
│   │           └── ops/            # Respaldos 3-2-1 + Healthchecks + Monitor de Colas/Caché
│   └── web/                        # Frontend Next.js App Router PWA Mobile-First (Cloudflare Workers)
├── packages/
│   ├── contracts/                  # @campusmente/contracts: Esquemas Zod, DTOs y tipos puros (0% node:crypto)
│   └── config/                     # @campusmente/config: TSConfig, ESLint boundaries y Prettier compartidos
├── docs/                           # Suite de Ingeniería de Software (01 al 06 + plan maestro)
├── odd/                            # Seguimiento Organic Driven Development
└── docker-compose.yml              # Entorno local reproducible (pgvector:pg16, redis:7-alpine, mailpit)
```

> [!IMPORTANT]
> **Lección de Ingeniería Aplicada desde el Día 1:** El paquete compartido `@campusmente/contracts` es **100% isomórfico puro** (únicamente `zod` y tipos TypeScript, cero módulos nativos `node:crypto` o `node:fs`). De este modo, el bundle cliente/Edge de Next.js en Cloudflare Workers y el servidor NestJS comparten exactamente los mismos contratos sin parches de Webpack.

---

## 5. Despliegue Híbrido `$0`/mes y Matriz de Portabilidad Multinube

| Capa | Puerto / Estándar | Despliegue Hoy (`$0`/mes) | Migración Directa a AWS | Migración Directa a Azure | Despliegue On-Premise UNSCH |
|---|---|---|---|---|---|
| **Frontend PWA + Edge** | Estáticos + Edge SSR (`OpenNext` / Next.js) | **Cloudflare Workers** + Cloudflare CDN/WAF | AWS Amplify / CloudFront + S3 | Azure Static Web Apps + Front Door | Contenedor Node + Nginx Reverse Proxy |
| **API + Workers** | Contenedor OCI (`Dockerfile` multi-etapa) | **Render Web Service Free** (`PROCESS_ROLE=all`) / CF Tunnel | Amazon ECS Fargate / App Runner | Azure Container Apps | Docker Compose en Servidor Centro de Cómputo UNSCH |
| **BD Relacional + Vectores** | PostgreSQL 16 + extensión estándar `vector` | **Neon Serverless Postgres** (Free Tier) | Amazon RDS / Aurora PostgreSQL (`pgvector`) | Azure Database for PostgreSQL Flexible | `pgvector/pgvector:pg16` en volumen RAID local |
| **Caché + Colas + Pub/Sub** | Protocolo estándar Redis `RESP` | **Upstash Redis** (Cloud) / `redis:7-alpine` (Local) | Amazon ElastiCache for Redis | Azure Cache for Redis | Contenedor `redis:7-alpine` con AOF habilitado |
| **Object Storage + CDN** | API estándar **S3** (`@aws-sdk/client-s3`) | **Cloudflare R2** (`10 GB` gratis, `$0` egress) | Amazon S3 + CloudFront | Azure Blob (S3 proxy / `AzureBlobAdapter`) | **MinIO** autoalojado en red UNSCH |
| **Pasarela y Modelos IA** | API compatible OpenAI/Gemini vía `AiRouterPort` | **Cloudflare AI Gateway** + Gemini Free + Groq Free | Amazon Bedrock (Claude / Nova) | Azure AI Foundry | Pasarela LiteLLM local / API institucional |

---

## 6. Registro de Decisiones de Arquitectura (`ADRs`)

### `ADR-001` — Adopción de Monolito Modular Hexagonal *Cloud-Agnostic*
- **Contexto:** Un sistema con 3 roles, motor clínico, IA, colas y analítica podría fragmentarse prematuramente en microservicios (elevando latencia de red, complejidad operativa y costos de RAM) o acoplarse directamente a un proveedor cloud.
- **Decisión:** Construir un **Monolito Modular con Arquitectura Hexagonal** en NestJS donde cada dominio vive en su propio módulo con fronteras verificadas por ESLint, consumiendo infraestructura externa exclusivamente a través de puertos (`*Port`).
- **Consecuencias:** (+) Costo operativo `$0`, transacciones ACID limpias, despliegue simple en un contenedor y posibilidad de separar el proceso `worker` horizontalmente cuando la carga crezca. (-) Requiere disciplina estricta de inversión de dependencias.

### `ADR-002` — Separación de Dos Velocidades: Psicometría/Crisis Síncrona vs. IA Asíncrona (`BullMQ + SSE`)
- **Contexto:** Los modelos de alto razonamiento tardan varios segundos; bloquear una petición HTTP móvil durante `6 s` degrada la experiencia en redes 3G/4G de Ayacucho y pone en peligro la respuesta inmediata ante una crisis.
- **Decisión:** Ejecutar el cálculo de las 5 dimensiones y el cortafuegos de crisis de forma **100% síncrona y determinista (`< 100 ms`)**, delegando el razonamiento profundo IA + `RAG` a la cola `BullMQ` (`assessment.analyze`) y transmitiendo el resultado vía `SSE`.
- **Consecuencias:** (+) Seguridad clínica instantánea, cero *timeouts* HTTP y resiliencia ante picos de carga. (-) Introduce estado eventual (`PROCESSING -> AI_COMPLETED`) gestionado explícitamente en la UI.

### `ADR-003` — Enrutamiento de Modelos por Criticidad (`ModelRouter`) sobre Cloudflare AI Gateway
- **Contexto:** Usar un modelo ligero para todo sacrifica profundidad clínica-contextual; usar un modelo pesado razonador en cada micro-interacción agota cuotas gratuitas y añade latencia innecesaria.
- **Decisión:** Interponer **Cloudflare AI Gateway** y un `ModelRouter` con dos niveles: **`REASONING`** (`Gemini 2.5 Pro` -> fallback `Gemini 2.5 Flash Thinking`) reservado para el análisis integral post-tamizaje y el Pre-Informe del Psicólogo, y **`FAST`** (`Gemini 2.5 Flash` -> fallback `Groq Llama-3.3-70B`) para el Reestructurador Cognitivo en 3 pasos, además de modo determinista `AI_FALLBACK`.
- **Consecuencias:** (+) Máxima calidad de razonamiento donde realmente importa, latencia baja en herramientas interactivas, observabilidad centralizada y operación `$0`/mes.

### `ADR-004` — Unificación Relacional y Vectorial en PostgreSQL 16 + `pgvector`
- **Contexto:** Mantener una base vectorial externa separada (Pinecone/Qdrant Cloud) añade otro servicio externo que sincronizar, respaldar y asegurar.
- **Decisión:** Almacenar tanto el modelo transaccional como los embeddings psicoeducativos (`vector(768)` con índice `HNSW`) dentro de **PostgreSQL 16 (`pgvector`)**.
- **Consecuencias:** (+) Integridad referencial ACID entre `knowledge_documents` y `knowledge_chunks`, un único flujo de respaldo 3-2-1 y portabilidad total entre Docker local, Neon, AWS RDS y Azure.

### `ADR-005` — Protocolo Estándar S3 sobre Cloudflare R2 para Activos CDN y Respaldos Cifrados
- **Contexto:** Se requiere servir imágenes de la Guía Visual UNSCH con velocidad de CDN sin cargos por tráfico de salida (*egress*) y almacenar respaldos automatizados fuera del servidor de base de datos.
- **Decisión:** Implementar `StoragePort` con `@aws-sdk/client-s3` apuntando a **Cloudflare R2** (`$0` egress), separando un prefijo público cacheado en CDN (`public/guide/*`) y un prefijo privado para respaldos cifrados con `AES-256-GCM` (`private/backups/*`).
- **Consecuencias:** (+) Compatible sin cambios de código con Amazon S3 y MinIO; cero riesgo de facturas sorpresa por ancho de banda.

### `ADR-006` — Exclusión de Gestión de Citas y Adopción de Guía Visual + Pase Discreto (`QR` + Código Corto)
- **Contexto:** Integrar un motor de agendamiento médico chocaría con el flujo administrativo interno presencial de Bienestar Universitario UNSCH y cargaría al psicólogo con burocracia digital duplicada.
- **Decisión:** No gestionar citas (`RN-01`). En su lugar, proveer la **Guía Visual Ilustrada Paso a Paso** y un **Pase Discreto Cifrado** legible tanto por cámara QR como por **código corto de 6 caracteres** en una única pantalla ultraligera para el psicólogo.
- **Consecuencias:** (+) Adopción inmediata en consultorio real incluso en PCs de escritorio sin webcam; reduce de 15 minutos a **10 segundos** la puesta en contexto inicial del psicólogo.

### `ADR-007` — Aislamiento Clínico Duro (`ClinicalPrivacyGuard`) y k-Anonimato ($k \ge 10$)
- **Contexto:** En un entorno universitario, la filtración o consulta administrativa de evaluaciones psicológicas individuales destruiría la confianza estudiantil y vulneraría la privacidad de datos sensibles de salud.
- **Decisión:** Bloquear por arquitectura (`ClinicalPrivacyGuard`) todo acceso del rol `ADMIN` a registros individuales, cifrar snapshots clínicos con `AES-256-GCM` y suprimir automáticamente cualquier celda del Mapa de Calor UNSCH con menos de `10` estudiantes únicos.
- **Consecuencias:** (+) Cumplimiento riguroso de privacidad por diseño; el administrador obtiene inteligencia institucional accionable por facultad sin comprometer a ningún estudiante.

### `ADR-008` — PWA *Mobile-First* en Next.js y Flujo Obligatorio de Diseño con Figma MCP + 21st (`ADR-024`)
- **Contexto:** Los estudiantes acceden mayoritariamente desde teléfonos móviles Android/iOS, mientras que Psicólogos y Administradores operan en pantallas de escritorio. Además, codificar interfaces directamente sin sistema visual previo produce inconsistencias UX.
- **Decisión:** Construir una única aplicación **Web Responsive *Mobile-First* instalable como PWA** en Next.js, y exigir por regla de proyecto (`.agents/rules/frontend-figma.md`) que el 100% de pantallas se diseñen y aprueben previamente mediante **Figma MCP (`figma_figma`) + 21st MCP (`21st`)** una vez completados y probados todos los bloques backend.
- **Consecuencias:** (+) Cero fricción de tiendas de aplicaciones (instalación instantánea desde navegador), soporte *offline* de emergencia y calidad visual profesional consistente.
