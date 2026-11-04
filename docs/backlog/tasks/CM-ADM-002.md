# CM-ADM-002 — Capturar lectura de recursos y preparación

Bloque: F8. Estado: **COMPLETADO**. Evidencia: [adm-002-usage-event-capture-and-anti-idor](../../evidencias/adm-002-usage-event-capture-and-anti-idor.md).

## Preparación

Dependencias: [CM-ADM-001](CM-ADM-001.md), [CM-CNT-007](CM-CNT-007.md), [CM-CHK-002](CM-CHK-002.md), [CM-FIC-002](CM-FIC-002.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-ADMIN-03](../../02-requisitos-funcionales-campusmente.md), [RF-SIM-07](../../02-requisitos-funcionales-campusmente.md), [HU-ADMIN-03](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

POST /usage-events con catálogo server/cliente, valida referencia propia/publicada; no coleccionar preocupaciones ni respuestas de escenarios.

## Verificación de aceptación

Lectura/repetición/eventId siguen definición de métrica; id ajeno/extra campos rechazados.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-SIM-07/CA-01 | Las métricas no revelan contenido personal ni identidad individual a administradores no autorizados. |
| RF-ADMIN-03/CA-01 | Los indicadores no muestran respuestas individuales ni permiten reidentificar fácilmente a un estudiante. |
| RF-ADMIN-03/CA-02 | El período de consulta se puede seleccionar. |
| RF-ADMIN-03/CA-03 | Las métricas señalan que no equivalen a diagnóstico poblacional. |
| HU-ADMIN-03/CA-01 | Escenario: Visualizar métricas por período Dado que el administrador selecciona un rango de fechas Cuando abre el panel de métricas Entonces ve evaluaciones iniciadas/completadas, uso de simulador, QR generados/consultados, recursos y métricas técnicas LLM agregadas. |
| HU-ADMIN-03/CA-02 | Escenario: Protección de identidad Dado que el administrador visualiza métricas Cuando cambia filtros o periodo Entonces no recibe nombres, correos, textos libres ni respuestas individuales. |

## Superficies de edición propuestas

- `apps/api/src/administration/**`
- `apps/web/app/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
