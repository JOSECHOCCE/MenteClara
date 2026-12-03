# MenteClara UNSCH (CampusMente v2)

> **Sistema inteligente de detección temprana, acompañamiento y triaje psicológico universitario** para la Universidad Nacional de San Cristóbal de Huamanga (UNSCH).

---

## Estado actual: Reconstrucción desde cero (`v2 Clean Slate`)

El prototipo histórico `v1` fue archivado intacto en la rama [`archive/v1-legacy`](../../tree/archive/v1-legacy).  
Actualmente estamos construyendo **v2 desde cero** bajo una **Arquitectura Hexagonal *Cloud-Agnostic* Orientada a Eventos e IA Compuesta**:

- **Frontend:** Next.js PWA *Mobile-First* (diseñado en Figma vía MCP + 21st) servido en Cloudflare Workers + CDN.
- **Backend:** NestJS modular hexagonal (`packages/contracts` *Contract-First*).
- **Datos y Vectores:** PostgreSQL 16 + `pgvector` (Prisma ORM).
- **Caché y Colas Asíncronas:** Redis + BullMQ Workers (respuestas `< 100 ms` + procesamiento IA/RAG y respaldos en segundo plano).
- **Storage y Pasarela IA:** Protocolo S3 (`Cloudflare R2 + CDN`, migrable a Amazon S3 / MinIO) y `Cloudflare AI Gateway` con enrutamiento de modelos por criticidad.

Consulta el plan completo y las 27 tareas en [docs/plan-v2-implementacion.md](docs/plan-v2-implementacion.md).
