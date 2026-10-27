# Evidencia CM-CNT-001: Modelar contenido versionado y metadatos

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-CNT-001                                                                                                 |
| **Bloque**          | F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis (Módulo Editorial) |
| **Fecha**           | 2026-10-27                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | RF-CONT-03/CA-01, RF-CONT-03/CA-02, RF-CONT-06/CA-01, RF-CONT-06/CA-02, RNF-MOD-05/CA-01, DOC-09 §10       |

---

## 1. Contexto y Objetivos

Como base estructural para el módulo de **Contenido Psicoeducativo y Biblioteca Institucional** de **CampusMente v2**, la tarea **CM-CNT-001** establece el modelo de datos relacional y los contratos canónicos de dominio para recursos, versiones editoriales y revisiones clínicas:

1. **Modelos Relacionales en PostgreSQL (`prisma/schema.prisma`):**
   - Entidad `ContentResource` (`content_resources`): Agrupador lógico del recurso; identificador UUID, slug URL único y normalizado (`slug` con `@unique`), categoría temática (`category`), tipo de recurso (`resource_type`), referencia a versión vigente (`current_version_id`) e índices de búsqueda.
   - Entidad `ContentVersion` (`content_versions`): Versión inmutable del contenido; número de versión secuencial por recurso (`@@unique([contentResourceId, versionNumber])`), título (1–250 chars), resumen opcional, cuerpo en Markdown (`body_markdown`), **fuente bibliográfica/clínica verificable obligatoria** (`source_reference`, `RF-CONT-06/CA-01`), estado del ciclo de vida (`DRAFT`, `IN_REVIEW`, `APPROVED`, `PUBLISHED`, `ARCHIVED`), rango de vigencia histórica (`valid_from`, `valid_to`), autor (`created_by_user_id`), revisor clínico (`approved_by_user_id`) y fechas de publicación/archivado.
   - Entidad `ContentReview` (`content_reviews`): Registro de revisión clínica por pares profesionales; versión evaluada (`content_version_id`), revisor con rol clínico (`reviewer_user_id`), decisión formal (`APPROVED`, `CHANGES_REQUESTED`, `REJECTED`), observaciones (`comments`) y fecha de revisión.
   - Relaciones en `User`: Relaciones inversas `createdContentVersions`, `approvedContentVersions`, `contentReviews`.
2. **Contratos Puros de Dominio (`@campusmente/contracts`):**
   - Enums: `ContentCategory`, `ContentResourceType`, `ContentVersionStatus`, `ContentReviewDecision`.
   - Interfaces: `ContentResource`, `ContentVersion`, `ContentReview`, `CreateContentResourceInput`, `CreateContentVersionInput`, `SubmitContentReviewInput`.
   - Validación de slug (`isValidContentSlug`): Minúsculas, números y guiones (3–200 chars).
   - Validaciones de entrada (`validateContentResourceInput`, `validateContentVersionInput`, `validateContentReviewInput`).
   - Regla de visibilidad (`isVersionVisibleToStudent`): Garantiza deterministamente que borradores, revisiones o versiones archivadas **no son visibles al estudiante** (`RF-CONT-03/CA-01`). Solo `PUBLISHED` es visible.
   - Regla de vigencia temporal (`isVersionEffective`): Determina si una versión estuvo vigente en una fecha dada según su ventana `[validFrom, validTo]` (`RF-CONT-06/CA-02`).
3. **DTOs de API con Zod (`apps/api/src/content/dto/content.dto.ts`):**
   - Esquemas `createContentResourceDtoSchema`, `createContentVersionDtoSchema` y `submitContentReviewDtoSchema` con validación estricta de fuente obligatoria y comentarios en solicitudes de cambio.

---

## 2. Componentes Implementados

### 2.1 Esquema de Base de Datos (`prisma/schema.prisma`)
- Modelos `ContentResource`, `ContentVersion`, `ContentReview` con llaves foráneas hacia `users`, índices compuestos y restricciones de unicidad.

### 2.2 Contratos Puros de Dominio (`packages/contracts/src/content.ts` y `index.ts`)
- Tipos de dominio, validaciones sin dependencias externas y funciones puras de negocio.

### 2.3 DTOs de API (`apps/api/src/content/dto/content.dto.ts`)
- Esquemas de validación Zod integrados con el pipeline de NestJS.

### 2.4 Pruebas Automatizadas
- `packages/contracts/src/content.spec.ts`: 11 pruebas unitarias de contratos, enums y reglas puras.
- `apps/api/test/content-model.spec.ts`: 9 pruebas de mapeo físico Prisma DMMF, validación Zod y criterios de aceptación.

---

## 3. Métricas de Prueba y Verificación

| Métrica | Valor |
| --- | --- |
| **Pruebas previas en Contracts** | 78 |
| **Pruebas nuevas en Contracts** | 11 (`content.spec.ts`) |
| **Total acumulado en Contracts** | 89 (100% PASS) |
| **Pruebas nuevas en API (DMMF/DTO)** | 9 (`test/content-model.spec.ts`) |
| **Total pruebas nuevas CM-CNT-001** | 20 |
| **Resultado de Verificación** | **PASS** (Cero regresiones, typecheck y linter limpios) |
