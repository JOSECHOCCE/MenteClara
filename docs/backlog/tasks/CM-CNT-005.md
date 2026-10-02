# CM-CNT-005 — Construir panel de edición, revisión y publicación

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CNT-004](CM-CNT-004.md), [CM-FND-011](CM-FND-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-CONT-03](../../02-requisitos-funcionales-campusmente.md), [RF-CONT-04](../../02-requisitos-funcionales-campusmente.md), [RF-CONT-05](../../02-requisitos-funcionales-campusmente.md), [HU-CONT-01](../../05-historias-de-usuario-campusmente.md), [HU-CONT-02](../../05-historias-de-usuario-campusmente.md), [HU-CONT-03](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Pantallas por permiso con comparación de versión/fuente/revisión y confirmación de publicación/archivo.

## Verificación de aceptación

Ciclo navegador DRAFT a PUBLISHED y archivo; estudiante y admin sin rol clínico no aprueban.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-CONT-03/CA-01 | Un borrador no es visible al estudiante. |
| RF-CONT-03/CA-02 | Se registra autor y fecha de creación. |
| RF-CONT-04/CA-01 | Solo un rol con permiso clínico puede aprobar contenido de orientación o crisis. |
| RF-CONT-04/CA-02 | La aprobación registra revisor, fecha y versión. |
| RF-CONT-05/CA-01 | No se puede publicar contenido no aprobado. |
| RF-CONT-05/CA-02 | El contenido archivado deja de aparecer a estudiantes y RAG. |
| RF-CONT-05/CA-03 | Se conserva trazabilidad histórica de versiones. |
| HU-CONT-01/CA-01 | Escenario: Crear borrador Dado que el usuario tiene permiso de edición de contenido Cuando registra título, cuerpo, categoría, fuente y responsable Entonces el sistema guarda el recurso en estado Borrador Y no lo muestra a estudiantes ni lo entrega a RAG. |
| HU-CONT-02/CA-01 | Escenario: Aprobar contenido Dado que un recurso está en borrador o revisión Cuando el revisor clínico lo aprueba Entonces el sistema registra revisor, fecha y versión Y lo deja disponible para publicación. |
| HU-CONT-02/CA-02 | Escenario: Usuario no autorizado Dado que un administrador sin permiso clínico intenta aprobar contenido clínico Cuando solicita aprobación Entonces el sistema deniega la operación. |
| HU-CONT-03/CA-01 | Escenario: Publicar recurso aprobado Dado que un recurso fue aprobado Cuando el revisor lo publica Entonces el estudiante puede verlo Y el mecanismo RAG puede considerarlo como fuente vigente. |
| HU-CONT-03/CA-02 | Escenario: Archivar recurso Dado que un recurso publicado está desactualizado Cuando el revisor lo archiva Entonces deja de aparecer a estudiantes Y deja de recuperarse para Gemini. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
