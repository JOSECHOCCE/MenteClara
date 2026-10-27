# Evidencia CM-CNT-006: Consultar biblioteca psicoeducativa con filtros y búsqueda

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-CNT-006                                                                                                 |
| **Bloque**          | F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis (Módulo Editorial) |
| **Fecha**           | 2026-10-27                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | RF-CONT-03/CA-01, RF-CONT-06/CA-01, RNF-MOD-05, RNF-PERF-09, DOC-09 §10                                     |

---

## 1. Contexto y Objetivos

Para que la comunidad universitaria y los estudiantes de la UNSCH consulten recursos psicoeducativos confiables y científicamente respaldados, la tarea **CM-CNT-006** implementa los mecanismos de consulta, filtrado y búsqueda del catálogo público/estudiante:

1. **Aislamiento Clínico Estricto (RF-CONT-03/CA-01):**
   - El catálogo de la biblioteca (`GET /content/library`) solo indexa y retorna recursos que poseen una versión oficial vigente en estado `PUBLISHED` (`currentVersionId: { not: null }`).
   - Recursos que se encuentren exclusivamente en borrador (`DRAFT`), en revisión clínica (`IN_REVIEW`) o archivados (`ARCHIVED`) están incondicionalmente excluidos de las respuestas del catálogo.
   - Cualquier intento de acceder por slug a un recurso no publicado o inexistente devuelve `404 Not Found`.

2. **Consulta con Filtros y Búsqueda Textual (`GET /content/library`):**
   - **Filtro por Categoría:** Filtrado temático estricto mediante enum `ContentCategory` (`ANXIETY`, `STRESS`, `SLEEP`, `DEPRESSION_INFO`, etc.).
   - **Filtro por Tipo de Recurso:** Filtrado por `ContentResourceType` (`ARTICLE`, `FAQ`, `EXERCISE`, `SIMULATOR_CONTENT`, `CRISIS_GUIDANCE`).
   - **Búsqueda Textual `q`:** Búsqueda insensible a mayúsculas/minúsculas sobre el slug del recurso, título de la versión publicada o resumen pedagógico.
   - **Paginación Segura:** Paginación con valores por defecto (`page=1`, `limit=20`, límite superior clamped a 100).

3. **Consulta de Detalle por Slug URL Amigable (`GET /content/library/:slug`):**
   - Expone la versión publicada oficial completa con su cuerpo en Markdown (`bodyMarkdown`), metadatos de vigencia (`publishedAt`, `validFrom`, `validTo`) y la fuente bibliográfica o clínica obligatoria (`sourceReference`, `RF-CONT-06/CA-01`).
   - Si el recurso no cuenta con versión vigente `PUBLISHED`, devuelve `404 Not Found`.

4. **Acceso Abierto y Protegido (@Public):**
   - Los endpoints de la biblioteca cuentan con el decorador `@Public()`, permitiendo la lectura sin barreras a estudiantes autenticados y visitantes anónimos de la comunidad universitaria.

---

## 2. Componentes Implementados

### 2.1 Dominio y Contratos (`packages/contracts/src/content.ts`)
- Tipos e interfaces de consulta:
  - `ContentLibraryQueryParams`: Parámetros tipados de búsqueda y paginación.
  - `ContentLibraryItem`: Vista pública de un recurso en el catálogo.
  - `ContentLibraryDetail`: Detalle completo con cuerpo Markdown y fuente obligatoria.
  - `PaginatedLibraryResult<T>`: Estructura canónica de paginación con `items`, `total`, `page`, `limit`, `totalPages`.
  - Función pura de dominio `filterPublishedLibraryItems(resources, query)`: Algoritmo de filtrado in-memory con soporte de coincidencia textual, categoría, tipo de recurso y paginación `skip/take`.

### 2.2 DTOs de Validación (`apps/api/src/content/dto/content.dto.ts`)
- `contentLibraryQueryDtoSchema`: Esquema Zod con `z.coerce.number()` para `page` y `limit`, validación estricta de enums y límites de tamaño.

### 2.3 Capa de Servicio y Controlador (`apps/api/src/content/`)
- `ContentService.getLibraryCatalog(query)`: Consulta relacional optimizada en Prisma con orden descendente por actualización, paginación y proyección a `ContentLibraryItem`.
- `ContentService.getLibraryResourceBySlug(slug)`: Consulta única por slug con verificación estricta de versión vigente `PUBLISHED`.
- `ContentController`: Endpoints `GET /content/library` y `GET /content/library/:slug` con `@Public()` y `ZodValidationPipe`.

### 2.4 Pruebas Automatizadas
- `packages/contracts/src/content.spec.ts`: 5 pruebas unitarias cubriendo la función pura `filterPublishedLibraryItems`.
- `apps/api/src/content/content.service.spec.ts`: 4 pruebas unitarias cubriendo filtrado, paginación, búsqueda por slug y aislamiento de borradores.
- `apps/api/test/content-library.api.spec.ts`: 13 pruebas de integración E2E HTTP cubriendo acceso público y de estudiantes, filtros, búsqueda, paginación, aislamiento clínico y validación de errores.

---

## 3. Métricas de Prueba y Verificación

| Métrica | Valor |
| --- | --- |
| **Pruebas previas en Contracts** | 95 |
| **Pruebas nuevas en Contracts** | 5 |
| **Total acumulado en Contracts** | 100 (100% pass) |
| **Pruebas previas en Apps/API** | 460 |
| **Pruebas nuevas en Apps/API** | 17 (4 unitarias + 13 integración) |
| **Total acumulado en Apps/API** | 477 pass (12 skipped) |
| **Total global del monorepo** | **577 pass (100% pass)** |

---

## 4. Trazabilidad de Commits y Evidencia

- Contratos y tipos: `packages/contracts/src/content.ts`, `packages/contracts/src/content.spec.ts`
- DTOs y validación: `apps/api/src/content/dto/content.dto.ts`
- Servicio y controlador: `apps/api/src/content/content.service.ts`, `apps/api/src/content/content.controller.ts`
- Pruebas E2E: `apps/api/test/content-library.api.spec.ts`
