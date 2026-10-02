# CM-CNT-002 — Crear y editar borradores de recursos

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CNT-001](CM-CNT-001.md), [CM-SEC-003](CM-SEC-003.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-CONT-03](../../02-requisitos-funcionales-campusmente.md), [HU-CONT-01](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

POST recurso/nueva versión y PATCH versión borrador con revisión optimista; conservar aprobación de versiones previas.

## Verificación de aceptación

Edición de PUBLISHED falla; revisión desactualizada 409; borrador no aparece a STUDENT.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-CONT-03/CA-01 | Un borrador no es visible al estudiante. |
| RF-CONT-03/CA-02 | Se registra autor y fecha de creación. |
| HU-CONT-01/CA-01 | Escenario: Crear borrador Dado que el usuario tiene permiso de edición de contenido Cuando registra título, cuerpo, categoría, fuente y responsable Entonces el sistema guarda el recurso en estado Borrador Y no lo muestra a estudiantes ni lo entrega a RAG. |

## Superficies de edición propuestas

- `apps/api/src/content/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
