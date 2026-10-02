# CM-CNT-003 — Enviar a revisión, aprobar o devolver correcciones

Bloque: F2. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-CNT-002](CM-CNT-002.md), [CM-SEC-004](CM-SEC-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-CONT-04](../../02-requisitos-funcionales-campusmente.md), [HU-CONT-02](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Transición submit-review; decisión review target versionId; CHANGES_REQUESTED/REJECTED son decisiones y regreso DRAFT sin aprobación; registrar revisor demo.

## Verificación de aceptación

Solo reviewer aprueba versión en revisión; cambios invalidan aprobación anterior; cada decisión queda registrada.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-CONT-04/CA-01 | Solo un rol con permiso clínico puede aprobar contenido de orientación o crisis. |
| RF-CONT-04/CA-02 | La aprobación registra revisor, fecha y versión. |
| HU-CONT-02/CA-01 | Escenario: Aprobar contenido Dado que un recurso está en borrador o revisión Cuando el revisor clínico lo aprueba Entonces el sistema registra revisor, fecha y versión Y lo deja disponible para publicación. |
| HU-CONT-02/CA-02 | Escenario: Usuario no autorizado Dado que un administrador sin permiso clínico intenta aprobar contenido clínico Cuando solicita aprobación Entonces el sistema deniega la operación. |

## Superficies de edición propuestas

- `apps/api/src/content/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
