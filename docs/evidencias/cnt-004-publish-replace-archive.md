# Evidencia CM-CNT-004: Publicar, reemplazar y archivar versiones de contenido

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-CNT-004                                                                                                 |
| **Bloque**          | F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis (Módulo Editorial) |
| **Fecha**           | 2026-10-27                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | RF-CONT-03/CA-01, RF-CONT-06/CA-02, RNF-MOD-05, RNF-INT-02/CA-01, DOC-09 §10                               |

---

## 1. Contexto y Objetivos

Como culminación del ciclo de vida editorial previo a la indexación RAG y la consulta pública en **CampusMente v2**, la tarea **CM-CNT-004** implementa la publicación oficial, reemplazo atómico y archivado de versiones de recursos psicoeducativos:

1. **Publicación Formal de Versión Aprobada (`POST /content/versions/:versionId/publish`):**
   - **Precondición Clínica:** Solo versiones formalmente en estado `APPROVED` pueden ser publicadas. Borradores o versiones en revisión son rechazados con `400 Bad Request`.
   - **Reemplazo Atómico de Versión Vigente:** Si el recurso ya contaba con una versión publicada activa (ej. `v1`), dicha versión es transicionada de forma atómica a `ARCHIVED`, registrando `archivedAt: now` y sellando su vigencia con `validTo: now`.
   - **Activación de Versión Oficial:** La nueva versión transiciona a `PUBLISHED`, registrando `publishedAt` y ventana de vigencia `[validFrom, validTo]` (`RF-CONT-06/CA-02`).
   - **Actualización del Puntero Lógico:** El recurso (`ContentResource`) actualiza su campo `currentVersionId` apuntando a la nueva versión vigente.

2. **Aislamiento Dinámico de Estudiantes (RF-CONT-03/CA-01):**
   - Inmediatamente tras la publicación, los estudiantes tienen acceso de lectura a la nueva versión `PUBLISHED` (`GET /content/versions/:versionId`).
   - Las versiones previas archivadas quedan restringidas exclusivamente para el equipo profesional y administrativo, devolviendo `403 Forbidden` a cualquier estudiante.

3. **Archivado Explícito de Recursos/Versiones (`POST /content/versions/:versionId/archive`):**
   - Permite dar de baja o archivar versiones obsoletas.
   - Si la versión archivada correspondía a la versión activa del recurso, el puntero `currentVersionId` se desvincula de forma segura (`currentVersionId: null`).
   - Rechaza con `400 Bad Request` si la versión ya se encontraba archivada.

4. **Trazabilidad y Auditoría Append-Only:**
   - Registro inmutable en `audit_events` para `CONTENT_VERSION_PUBLISHED` y `CONTENT_VERSION_ARCHIVED` con actor, rol y metadatos de vigencia.

---

## 2. Componentes Implementados

### 2.1 Dominio y Contratos (`packages/contracts/src/content.ts`)
- Funciones puras de dominio:
  - `canPublishVersion(status)`: Verifica que la versión esté en estado `APPROVED`.
  - `canArchiveVersion(status)`: Verifica que la versión no esté ya en estado `ARCHIVED`.

### 2.2 Capa de Aplicación y API (`apps/api/src/content/`)
- `ContentService`: Métodos transaccionales `publishVersion` y `archiveVersion` con actualización atómica de puntero de versión activa y archivado automático de versiones obsoletas.
- `ContentController`: Endpoints HTTP protegidos con `@Roles(PSYCHOLOGIST, CLINICAL_REVIEWER, ADMIN)` y `@UseGuards(SessionAuthGuard, RolesGuard)`.
- `dto/content.dto.ts`: Esquema `publishContentVersionDtoSchema` con Zod para rangos de vigencia temporal.

### 2.3 Pruebas Automatizadas
- `packages/contracts/src/content.spec.ts`: 2 pruebas unitarias de funciones puras de publicación y archivado.
- `apps/api/src/content/content.service.spec.ts`: 5 pruebas unitarias cubriendo publicación atómica, desvinculación de puntero, transiciones inválidas y auditoría.
- `apps/api/test/content-publish.api.spec.ts`: 9 pruebas de integración E2E HTTP cubriendo autenticación, RBAC, visibilidad dinámica de estudiantes y reemplazo de versiones.

---

## 3. Métricas de Prueba y Verificación

| Métrica | Valor |
| --- | --- |
| **Pruebas previas en Contracts** | 93 |
| **Pruebas nuevas en Contracts** | 2 (`content.spec.ts`) |
| **Total acumulado en Contracts** | 95 (100% PASS) |
| **Pruebas previas en API** | 446 |
| **Pruebas nuevas en API (CM-CNT-004)** | 14 (5 unitarias + 9 de integración API) |
| **Total acumulado en API** | 460 (100% PASS) |
| **Resultado de Verificación** | **PASS** (Cero regresiones, typecheck y linter limpios en todo el monorepo) |
