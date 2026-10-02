# Plan EXTERNO — Despliegue remoto condicionado a destino autorizado

Estado: PREPARADO_DOCUMENTALMENTE, no activo ni ejecutado.

## Entrada y refinamiento

Revisar [contratos](../22-decisiones-y-contratos-consolidados.md), evidencia de dependencias y código actual. Leer tarjetas, escoger un conjunto listo y acotado. Confirmar rutas, herramientas y comandos; convertirlo en plan ODD activo mediante el harness. Bloques son agrupaciones; el DAG de tareas decide el orden y permite trabajo independiente sin compartir superficies de escritura.

## Tareas del bloque

| Tarea | Dependencias reales | Verificación prevista |
|---|---|---|
| [CM-OPS-006](../backlog/tasks/CM-OPS-006.md) | CM-OPS-001, CM-OPS-005, CM-QAL-005 | URL y versión real registradas con smoke; sin destino autorizado BLOQUEADO; no inventar URL pública. |

## Salida verificable

Todas las tareas de este bloque cuentan con criterio/evidencia o bloqueo explícito. Contratos y manuales afectados coinciden con comportamiento real; errores, permisos y mocks están documentados. No pasar un consumidor cuya dependencia está bloqueada. Registrar fallos/reparaciones, revisión nativa cuando aplique y siguiente tarea. No crear commit, publicación o aprobación por el solo texto de este plan si el entorno requiere otros controles.
