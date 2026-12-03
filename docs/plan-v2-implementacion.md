# Plan de Implementación y Backlog Maestro — MenteClara UNSCH (v2 Clean Slate)

> **Estado:** Activo desde cero. El código y documentación históricos de `v1` permanecen archivados en la rama `archive/v1-legacy`.  
> **Principio rector:** Cada módulo nuevo se valida contra **PostgreSQL 16 (`pgvector`), Redis y servicios reales**, sin pruebas simuladas sobre strings estáticos.

## Índice de Especificaciones de Ingeniería (`v2.0.0`)

1. [01 — Visión, Propósito Institucional y Alcance UNSCH](01-vision-y-alcance.md)
2. [02 — Especificación de Requisitos de Software (SRS: 28 RF + 18 RNF)](02-requisitos-srs.md)
3. [03 — Arquitectura de Software: Vistas C4, Sistemas Distribuidos y ADRs](03-arquitectura-software-c4-adr.md)
4. [04 — Modelo de Datos Relacional/Vectorial, Redis, Colas BullMQ y S3/R2](04-modelo-datos-y-almacenamiento.md)
5. [05 — Especificación de Contratos API (REST + SSE), Psicometría e IA Compuesta](05-especificacion-api-e-ia.md)
6. [06 — Backlog Técnico Detallado Tarea por Tarea (27 Tareas)](06-backlog-ingenieria.md)

---

## 1. Visión Arquitectónica (*Event-Driven Compound AI + Cloud-Agnostic*)

El sistema combina una **Arquitectura Hexagonal (*Ports & Adapters*)** con un **Sistema de IA Compuesto Orientado a Eventos** en dos velocidades (síncrona `< 100 ms` y asíncrona mediante colas), operando a **`$0`/mes** hoy sobre Cloudflare + capa gratuita, y **100% portable a AWS, Azure o servidores propios de la UNSCH** cambiando únicamente variables `.env`.

### Matriz de Portabilidad Multinube

| Pieza Arquitectónica | Puerto en Dominio | Adaptador Hoy (`$0`) | Equivalente AWS | Equivalente Azure | Servidor Local UNSCH |
|---|---|---|---|---|---|
| **Frontend PWA + CDN** | `Next.js App Router` | Cloudflare Workers + CDN | AWS CloudFront + Amplify | Azure Static Web Apps | Contenedor Web + Nginx |
| **Servidor Backend** | `NestJS` (`Dockerfile`) | Render Free / CF Tunnel | AWS ECS / App Runner | Azure Container Apps | Docker en VPS UNSCH |
| **BD Relacional + Vectores** | `Prisma` + SQL `pgvector` | Neon PostgreSQL Free | Amazon RDS / Aurora | Azure DB for PostgreSQL | `pgvector/pgvector:pg16` |
| **Caché + Colas** | `CachePort` / `QueuePort` | Upstash Redis + BullMQ | Amazon ElastiCache | Azure Cache for Redis | `redis:7-alpine` |
| **Object Storage + Backups** | `StoragePort` (SDK S3) | Cloudflare R2 (`$0` egress) | Amazon S3 | Azure Blob Storage | MinIO (compatible S3) |
| **Pasarela y Router IA** | `AiRouterPort` | Cloudflare AI Gateway | AWS Bedrock | Azure AI Foundry | Directo API / LiteLLM |

---

## 2. Alcance Funcional Cerrado (3 Roles)

- **Estudiante (`STUDENT`):**
  - Exploración sin cuenta de la **Guía Visual con imágenes de cómo sacar cita en Bienestar UNSCH** y ejercicios rápidos de calma.
  - **Tamizaje Híbrido con IA** que evalúa **5 dimensiones** (*Ansiedad, Ánimo/Depresión, Estrés/Burnout académico, Calidad de sueño y Riesgo urgente*) + causas probables universitarias.
  - **Centro de Acompañamiento Interactivo** para riesgo leve/moderado: *Respiración visual animada (4-4-4-4 / 4-7-8)*, *Aterrizaje sensorial 5-4-3-2-1*, *Reestructurador cognitivo en 3 pasos con IA*, *Desbloqueador de carga académica* y *Check-in diario de 30 seg con gráfica de evolución*.
  - **Pase Discreto de Contexto** con **código QR + código corto de 6 caracteres** (vigente 7 días y revocable) para llevar a su consulta presencial.
- **Psicólogo (`PSYCHOLOGIST`):**
  - Vista única ultraligera: escanea el QR con cámara o digita el código de 6 caracteres, lee en **10 segundos** el **Pre-Diagnóstico Orientativo / Contexto generado por la app** y marca *"Atendido"*.
- **Administrador (`ADMIN`):**
  - **Mapa de Calor anónimo por Facultades y Escuelas Profesionales de la UNSCH** (cacheado en Redis, con privacidad k-anónima y exportación CSV), gestión de usuarios/roles, actualización de pasos/imágenes de la guía en R2 y monitor técnico de colas/caché/respaldos.

---

## 3. Backlog Maestro de Implementación (7 Bloques — 27 Tareas)

### Bloque 0 — Respaldo de `v1` y Cimientos del Nuevo Monorepo
| ID | Tarea | Patrón / Tecnología | Verificación de Cierre |
|---|---|---|---|
| `MC-001` | Archivar código actual en rama `archive/v1-legacy` (push a GitHub) y limpiar workspace | Git branching seguro | Rama `archive/v1-legacy` en remoto y workspace limpio |
| `MC-002` | Inicializar monorepo limpio (`packages/contracts`, `packages/config`, `apps/api`, `apps/web`) + CI | Monorepo `pnpm` + Contract-First | `typecheck`, `lint`, `format:check` y `build` en verde |
| `MC-003` | Levantar `docker-compose.yml` local (`postgres:16-pgvector`, `redis:7-alpine`, `mailpit`) | Contenedores reproducibles | Healthchecks reales en verde para Postgres y Redis |
| `MC-004` | Esquema Prisma limpio desde cero + migración inicial + semilla real de Facultades/Escuelas UNSCH | Migraciones SQL limpias | `prisma migrate deploy` + seed verificado en Postgres real |

### Bloque 1 — Infraestructura Distribuida *Cloud-Agnostic*
| ID | Tarea | Patrón / Tecnología | Verificación de Cierre |
|---|---|---|---|
| `MC-INF-001` | Implementar `CachePort` + adaptador Redis (*Cache-Aside*, TTL e invalidación por prefijo) | Caché distribuida en memoria | Test de integración real midiendo *hit/miss* y expiración en Redis |
| `MC-INF-002` | Implementar `QueuePort` + BullMQ con *Workers*, *backoff* exponencial y *Dead-Letter Queue* | Colas de mensajes asíncronas | Test real encolando jobs, simulando fallo y verificando reintento/DLQ |
| `MC-INF-003` | Implementar `StoragePort` con protocolo S3 (`@aws-sdk/client-s3`) conectado a **Cloudflare R2 + CDN** | Object Storage + CDN | Subida y lectura real de imagen servida por URL pública CDN |
| `MC-INF-004` | Motor de respaldos programados cifrados (`AES-256-GCM`) subidos automáticamente a **Cloudflare R2** | Respaldo Off-Site 3-2-1 | Ejecución real de backup → subida a R2 → descarga y restauración |

### Bloque 2 — Identidad (3 Roles), Seguridad y Guía Visual UNSCH
| ID | Tarea | Patrón / Tecnología | Verificación de Cierre |
|---|---|---|---|
| `MC-IDN-001` | Registro/Login con sesión `HttpOnly` respaldada en Redis, CSRF, Rate-Limit y RBAC (`STUDENT`, `PSYCHOLOGIST`, `ADMIN`) | Seguridad en capas + RBAC | Flujo HTTP real de registro (con Escuela UNSCH), login y revocación inmediata |
| `MC-IDN-002` | Gestión ligera de consentimientos informados + endpoints públicos sin cuenta para orientación inicial | Privacidad por diseño | Acceso público verificado + bloqueo `422` sin consentimiento en rutas sensibles |
| `MC-IDN-003` | API de **Guía Paso a Paso de Bienestar UNSCH** (pasos con imágenes en R2/CDN, horarios y estado del día cacheado) | CDN + Cache-Aside | Lectura desde caché `< 20 ms` e invalidación automática al editar desde Admin |
| `MC-IDN-004` | Bitácora de auditoría inmutable + `ClinicalPrivacyGuard` (aislamiento total de datos clínicos frente al `ADMIN`) | Aislamiento de dominio clínico | Prueba negativa confirmando `403` si un `ADMIN` intenta leer evaluaciones o pases |

### Bloque 3 — Arquitectura Compuesta de IA, RAG y Tamizaje Híbrido
| ID | Tarea | Patrón / Tecnología | Verificación de Cierre |
|---|---|---|---|
| `MC-AI-001` | Conectar **Cloudflare AI Gateway** + `ModelRouter` (*Tier Razonamiento*: Gemini Pro/Thinking; *Tier Rápido*: Flash/Groq) | AI Gateway + Model Tiering | Llamada real pasando por AI Gateway con caché IA, métricas y fallback probado |
| `MC-AI-002` | Biblioteca psicoeducativa + indexación vectorial asíncrona en `pgvector` mediante cola BullMQ | RAG asíncrono vectorial | Búsqueda semántica real devolviendo fragmentos relevantes por dimensión |
| `MC-AI-003` | Motor psicométrico determinista de **5 dimensiones** (PHQ-9, GAD-7, Burnout académico, Sueño, Riesgo) + Crisis | Reglas deterministas (`0%` fallo) | Batería exhaustiva de casos borde + activación inmediata de protocolo de crisis |
| `MC-AI-004` | Pipeline de **Tamizaje Híbrido Asíncrono**: respuesta `< 100 ms` + Worker IA generando análisis y Pre-Informe Clínico + SSE | Event-Driven Compound AI | Envío de evaluación → recepción instantánea de score → llegada vía SSE del análisis IA |
| `MC-AI-005` | Validador ético de salida (`Zod` + filtros clínicos) y suite Red-Teaming anti *prompt-injection* | Guardrails de seguridad IA | 100% de intentos de diagnóstico psiquiátrico, fármacos o evasión bloqueados |

### Bloque 4 — Micro-Herramientas, Seguimiento, Pase QR/Código y Mapa de Calor
| ID | Tarea | Patrón / Tecnología | Verificación de Cierre |
|---|---|---|---|
| `MC-DOM-001` | Endpoints de **4 Micro-Herramientas**: Respiración guiada, *Grounding 5-4-3-2-1*, Reestructurador IA (3 pasos) y Desbloqueador académico | Intervenciones breves guiadas | Flujos completos probados en API con persistencia de progreso |
| `MC-DOM-002` | *Check-in* diario de 30 seg (ánimo, sueño, estrés) + motor de tendencias y alertas de empeoramiento | Series temporales de bienestar | Cálculo verificado de racha, promedios semanales y alerta de tendencia |
| `MC-DOM-003` | Emisión de **Pase Discreto (`AES-256-GCM`) con QR + Código corto de 6 caracteres** y consulta única del Psicólogo | Criptografía + Token opaco | Emisión, lectura por QR y por código de 6 dígitos, revocación y marcado *"Atendido"* |
| `MC-DOM-004` | Agregador de **Mapa de Calor por Facultades y Escuelas UNSCH** con k-anonimato, caché en Redis y exportación CSV | Privacidad k-anónima + Caché | Grupos `< 10` suprimidos, respuesta servida desde Redis y CSV libre de inyección |

### Bloque 5 — Diseño en Figma MCP + 21st y Construcción Frontend PWA Mobile-First
| ID | Tarea | Patrón / Tecnología | Verificación de Cierre |
|---|---|---|---|
| `MC-UI-001` | Crear Sistema de Diseño en **Figma MCP** (apoyado con **21st**) + base Next.js **PWA instalable** | Design System + PWA | Archivo Figma validado + PWA instalable en móvil y escritorio |
| `MC-UI-002` | Diseñar en Figma e implementar: Portada sin fricción, **Guía ilustrada de Bienestar UNSCH** y Login/Registro | Mobile-First UX | Navegación fluida sin login para la guía + flujo completo de autenticación real |
| `MC-UI-003` | Diseñar en Figma e implementar: **Tamizaje Conversacional/Adaptativo**, Pantalla de Crisis y **Mapa de Bienestar** | Streaming / SSE UX | Evaluación conectada en vivo recibiendo el análisis IA en tiempo real |
| `MC-UI-004` | Diseñar en Figma e implementar: **Centro de Calma Interactivo** (Respiración animada, Grounding, Reestructurador, Check-in) | Micro-interacciones accesibles | Animaciones fluidas, accesibilidad por teclado y gráfica real de evolución |
| `MC-UI-005` | Diseñar en Figma e implementar: **Tarjeta Discreta QR/Código** (Estudiante) y **Vista Ligera del Psicólogo** | Escáner cámara + Input rápido | Escaneo desde celular real y lectura por código de 6 dígitos funcionando en vivo |
| `MC-UI-006` | Diseñar en Figma e implementar: **Consola Admin + Mapa de Calor UNSCH + Monitor de Colas/Caché/Backups** | Visualización institucional | Mapa de calor por facultades + panel de salud de arquitectura para la exposición |

### Bloque 6 — Despliegue Cloud Gratuito (`$0`) y Cierre para Exposición
| ID | Tarea | Patrón / Tecnología | Verificación de Cierre |
|---|---|---|---|
| `MC-DEP-001` | Desplegar en vivo: Frontend en **Cloudflare Workers**, R2 + CDN, AI Gateway, Neon Postgres, Upstash Redis y API Docker | Despliegue híbrido multinube | URLs públicas HTTPS funcionando desde celular y laptop sin costo |
| `MC-DEP-002` | Suite E2E Playwright sobre flujos críticos + Diagramas C4 definitivos alineados 1:1 con el código real | Trazabilidad arquitectónica | E2E en verde + paquete listo para demostración frente al docente |
