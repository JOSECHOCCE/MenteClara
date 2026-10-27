# Evidencia CM-CNT-002: Crear y editar borradores de recursos psicoeducativos

| Campo               | Valor                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Tarea**           | CM-CNT-002                                                                                                 |
| **Bloque**          | F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis (Módulo Editorial) |
| **Fecha**           | 2026-10-27                                                                                                 |
| **Estado**          | VERIFICADO                                                                                                 |
| **Criterios Clave** | RF-CONT-03/CA-01, RF-CONT-06/CA-01, RNF-MOD-05/CA-01, RNF-INT-02/CA-01, DOC-09 §10                        |

---

## 1. Contexto y Objetivos

Para la gestión del ciclo de vida editorial de contenidos en **CampusMente v2**, la tarea **CM-CNT-002** implementa la lógica de aplicación, servicio y controladores HTTP para crear y editar borradores de recursos psicoeducativos y sus versiones:

1. **Creación de Recursos y Versión Inicial (`POST /content/drafts`):**
   - Creación transaccional del recurso (`ContentResource`) y su versión borrador inicial `v1` (`ContentVersion` con estado `DRAFT`).
   - Normalización automática de slug URL único.
   - Exigencia estricta de **fuente bibliográfica/clínica verificable** (`sourceReference`, `RF-CONT-06/CA-01`).
   - Control de acceso por roles: restringido a `PSYCHOLOGIST`, `CLINICAL_REVIEWER` o `ADMIN` (`RNF-INT-02/CA-01`). Usuarios no autenticados reciben `401 Unauthorized`; estudiantes reciben `403 Forbidden`.

2. **Creación de Nueva Versión Borrador (`POST /content/resources/:resourceId/versions`):**
   - Cálculo automático y secuencial del siguiente número de versión (`versionNumber = max + 1`).
   - Permite ramificar un nuevo borrador a partir de un recurso existente sin alterar versiones publicadas o previas.

3. **Edición de Borradores (`PATCH /content/versions/:versionId`):**
   - Permite actualizar título, resumen, cuerpo en Markdown y fuente verificable.
   - **Garantía de Inmutabilidad (RNF-MOD-05/CA-01):** Solo versiones en estado `DRAFT` o `CHANGES_REQUESTED` admiten edición in situ. Versiones en estado `PUBLISHED` o `ARCHIVED` rechazan modificaciones con `400 Bad Request`.
   - Restringido al autor del borrador o a administradores.

4. **Consulta y Aislamiento de Estudiantes (`GET /content/drafts`, `GET /content/versions/:versionId`):**
   - Los listados de borradores están restringidos a personal clínico y administradores.
   - Si un estudiante intenta consultar una versión que no está en estado `PUBLISHED`, el sistema bloquea el acceso con `403 Forbidden` (`RF-CONT-03/CA-01`).

---

## 2. Componentes Implementados

### 2.1 Módulo y Controladores (`apps/api/src/content/`)
- `content.controller.ts`: Rutas protegidas con `@UseGuards(SessionAuthGuard, RolesGuard)` y decoradores `@Roles`.
- `content.service.ts`: Métodos de negocio con persistencia en Prisma (`createDraftResource`, `createDraftVersion`, `updateDraftVersion`, `getDraftVersion`, `listDrafts`).
- `content.module.ts`: Módulo NestJS registrado en `app.module.ts`.
- `dto/content.dto.ts`: Esquemas de validación Zod (`createDraftResourceSchema`, `updateContentVersionSchema`).

### 2.2 Pruebas Automatizadas
- `apps/api/src/content/content.service.spec.ts`: 9 pruebas unitarias cubriendo lógica de negocio, validaciones y reglas de inmutabilidad.
- `apps/api/test/content-drafts.api.spec.ts`: 10 pruebas de integración E2E/API cubriendo endpoints HTTP, serialización de errores, RBAC y aislamiento de roles.

---

## 3. Métricas de Prueba y Verificación

| Métrica | Valor |
| --- | --- |
| **Pruebas previas en API** | 405 (396 previas F1 + 9 en `content-model.spec.ts`) |
| **Pruebas nuevas en API (CM-CNT-002)** | 19 (9 unitarias en `content.service.spec.ts` + 10 E2E en `content-drafts.api.spec.ts`) |
| **Total acumulado en API** | 424 (100% PASS) |
| **Resultado de Verificación** | **PASS** (Cero regresiones, typecheck y linter limpios) |
