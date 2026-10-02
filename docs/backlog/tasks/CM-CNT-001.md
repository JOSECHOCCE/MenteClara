# CM-CNT-001 — Modelar contenido versionado y metadatos

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FND-005](CM-FND-005.md), [CM-IDN-005](CM-IDN-005.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-CONT-03](../../02-requisitos-funcionales-campusmente.md), [RF-CONT-06](../../02-requisitos-funcionales-campusmente.md), [RNF-MOD-05](../../03-requisitos-no-funcionales-campusmente.md), [HU-CONT-01](../../05-historias-de-usuario-campusmente.md), [HU-CONT-03](../../05-historias-de-usuario-campusmente.md), [HU-CONT-04](../../05-historias-de-usuario-campusmente.md), [DOC-09](../../09-modelo-datos-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Crear resources versions reviews con fuentes/responsables, revisión y vigencia; enums DRAFT IN_REVIEW APPROVED PUBLISHED ARCHIVED; current_version coherente.

## Verificación de aceptación

Migración y FK funcionan; versión publicada inmutable; fuente obligatoria y versiones únicas.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-CONT-03/CA-01 | Un borrador no es visible al estudiante. |
| RF-CONT-03/CA-02 | Se registra autor y fecha de creación. |
| RF-CONT-06/CA-01 | El contenido publicado tiene fuente y responsable. |
| RF-CONT-06/CA-02 | Se puede identificar qué versión estuvo vigente en una fecha determinada. |
| RNF-MOD-05/CA-01 | Las actualizaciones de recursos, prompts, mensajes de crisis y reglas deberán conservar versión, responsable, fecha, estado y posibilidad de archivado. |
| HU-CONT-01/CA-01 | Escenario: Crear borrador Dado que el usuario tiene permiso de edición de contenido Cuando registra título, cuerpo, categoría, fuente y responsable Entonces el sistema guarda el recurso en estado Borrador Y no lo muestra a estudiantes ni lo entrega a RAG. |
| HU-CONT-03/CA-01 | Escenario: Publicar recurso aprobado Dado que un recurso fue aprobado Cuando el revisor lo publica Entonces el estudiante puede verlo Y el mecanismo RAG puede considerarlo como fuente vigente. |
| HU-CONT-03/CA-02 | Escenario: Archivar recurso Dado que un recurso publicado está desactualizado Cuando el revisor lo archiva Entonces deja de aparecer a estudiantes Y deja de recuperarse para Gemini. |
| HU-CONT-04/CA-01 | Escenario: Consultar trazabilidad Dado que el revisor abre un recurso Cuando visualiza sus detalles Entonces ve versión, fuente, responsable, estado y fechas de creación/revisión/publicación según corresponda. |

## Superficies de edición propuestas

- `prisma/**`
- `apps/api/src/content/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
