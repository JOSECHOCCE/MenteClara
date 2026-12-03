# MenteClara UNSCH (CampusMente v2)

> **Sistema inteligente de detección temprana, acompañamiento breve y puente preclínico universitario** para la **Universidad Nacional de San Cristóbal de Huamanga (UNSCH)** — Curso de Arquitectura de Software.

---

## Estado Actual: Reconstrucción Limpia desde Cero (`v2 Clean Slate`)

El prototipo histórico `v1` fue archivado intacto en la rama [`archive/v1-legacy`](../../tree/archive/v1-legacy).  
La versión **`v2`** se construye íntegramente desde cero bajo una **Arquitectura Hexagonal *Cloud-Agnostic* Orientada a Eventos e IA Compuesta** operando a **`$0`/mes** en capas gratuitas y 100% portable a AWS, Azure o servidores propios de la UNSCH:

- **Frontend:** Next.js App Router **PWA *Mobile-First*** (diseñado previamente en **Figma MCP + 21st MCP**) desplegado en **Cloudflare Workers + CDN**.
- **Backend:** **NestJS** modular hexagonal con contratos compartidos en `@campusmente/contracts` (*Contract-First*).
- **Datos Relacionales y Vectoriales:** **PostgreSQL 16 + `pgvector`** (`HNSW` de `768` dimensiones vía Prisma ORM).
- **Caché, Sesiones y Colas Asíncronas:** **Redis 7 + BullMQ** (plano síncrono `< 100 ms` + workers asíncronos con *backoff*, `DLQ` y entrega en vivo vía `SSE`).
- **Object Storage, CDN y Respaldos 3-2-1:** Protocolo estándar **S3** sobre **Cloudflare R2** (imágenes públicas en CDN e instantáneas privadas de BD cifradas con `AES-256-GCM`).
- **Pasarela y Enrutador de IA Compuesta:** **Cloudflare AI Gateway** + `ModelRouter` (*High-Reasoning*: `Gemini 2.5 Pro` / `Flash Thinking`; *Fast*: `Gemini 2.5 Flash` / `Groq Llama-3.3-70B`) subordinados a un motor psicométrico y de crisis **100% determinista**.

---

## Suite de Documentación de Ingeniería de Software (`docs/`)

| Documento | Contenido de Ingeniería |
|---|---|
| [01 — Visión, Propósito y Alcance UNSCH](docs/01-vision-y-alcance.md) | Problemática real en la UNSCH, catálogo de 9 facultades, 3 roles (`STUDENT`, `PSYCHOLOGIST`, `ADMIN`), exclusión explícita de citas y reglas éticas `RN-01..08`. |
| [02 — Especificación de Requisitos (SRS)](docs/02-requisitos-srs.md) | **28 Requisitos Funcionales (`RF`)** con criterios de aceptación verificables y **18 Requisitos No Funcionales (`RNF`)** bajo ISO/IEC 25010. |
| [03 — Arquitectura de Software: C4 y ADRs](docs/03-arquitectura-software-c4-adr.md) | Diagramas C1, C2, C3 y secuencia de dos velocidades, caché en 3 niveles, colas BullMQ + DLQ, respaldos 3-2-1, matriz multinube y `ADR-001..008`. |
| [04 — Modelo de Datos, Vectores, Redis y R2](docs/04-modelo-datos-y-almacenamiento.md) | Diagrama `ERD` completo de las **19 tablas** en PostgreSQL 16 + `pgvector(768)`, índices `HNSW`, topología de claves Redis y prefijos S3 en Cloudflare R2. |
| [05 — Especificación de API (REST/SSE) e IA](docs/05-especificacion-api-e-ia.md) | Contratos HTTP/SSE por rol, catálogo de errores, fórmulas exactas de las 5 dimensiones psicométricas, `CrisisFirewall`, `ModelRouter` y `EthicalOutputValidator`. |
| [06 — Backlog de Ingeniería Tarea por Tarea](docs/06-backlog-ingenieria.md) | Especificación técnica detallada y pruebas reales obligatorias de las **27 tareas (`MC-001` a `MC-DEP-002`)** organizadas en 7 bloques. |
| [Resumen Ejecutivo del Plan v2](docs/plan-v2-implementacion.md) | Vista ejecutiva consolidada de portabilidad multinube y hoja de ruta por bloques. |
