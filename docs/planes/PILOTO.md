# Plan PILOTO — Validaciones responsables para uso real

Estado: PREPARADO_DOCUMENTALMENTE, no activo ni ejecutado.

## Entrada y refinamiento

Revisar [contratos](../22-decisiones-y-contratos-consolidados.md), evidencia de dependencias y código actual. Leer tarjetas, escoger un conjunto listo y acotado. Confirmar rutas, herramientas y comandos; convertirlo en plan ODD activo mediante el harness. Bloques son agrupaciones; el DAG de tareas decide el orden y permite trabajo independiente sin compartir superficies de escritura.

## Tareas del bloque

| Tarea | Dependencias reales | Verificación prevista |
|---|---|---|
| [CM-VAL-001](../backlog/tasks/CM-VAL-001.md) | CM-FIN-001 | Acta/fuentes/revisor/fecha reales adjuntos; faltantes BLOQUEAN_PILOTO y nunca reemplazados por firma de agente. |
| [CM-VAL-002](../backlog/tasks/CM-VAL-002.md) | CM-FIN-001 | Datos institucionales con fuente/responsable/fecha; no números ni dominio inventados; autorización profesional real verificable. |
| [CM-VAL-003](../backlog/tasks/CM-VAL-003.md) | CM-FIN-001 | Documentos aprobados por responsables, configuración real y validación seguridad; demo sola no desbloquea piloto. |

## Salida verificable

Todas las tareas de este bloque cuentan con criterio/evidencia o bloqueo explícito. Contratos y manuales afectados coinciden con comportamiento real; errores, permisos y mocks están documentados. No pasar un consumidor cuya dependencia está bloqueada. Registrar fallos/reparaciones, revisión nativa cuando aplique y siguiente tarea. No crear commit, publicación o aprobación por el solo texto de este plan si el entorno requiere otros controles.
