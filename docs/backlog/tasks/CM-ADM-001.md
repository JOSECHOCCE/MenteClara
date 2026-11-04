# CM-ADM-001 — Crear catálogo de eventos y medidas de uso

Bloque: F8. Estado: **COMPLETADO**. Evidencia: [adm-001-event-catalog-and-usage-metrics](../../evidencias/adm-001-event-catalog-and-usage-metrics.md).

## Preparación

Dependencias: [CM-SIM-004](CM-SIM-004.md), [CM-EVA-006](CM-EVA-006.md), [CM-CNT-006](CM-CNT-006.md), [CM-LLM-006](CM-LLM-006.md), [CM-QRP-008](CM-QRP-008.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-ADMIN-03](../../02-requisitos-funcionales-campusmente.md), [RNF-OBS-02](../../03-requisitos-no-funcionales-campusmente.md), [HU-ADMIN-03](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Eventos permitidos por evaluación iniciada/enviada, biblioteca, simulador, ficha, QR y LLM; atribución interna minimizada; eventId idempotente.

## Verificación de aceptación

Inicio directo y borrador cuentan una vez; bots/retry no inflan; ningún payload acepta texto psicológico.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-ADMIN-03/CA-01 | Los indicadores no muestran respuestas individuales ni permiten reidentificar fácilmente a un estudiante. |
| RF-ADMIN-03/CA-02 | El período de consulta se puede seleccionar. |
| RF-ADMIN-03/CA-03 | Las métricas señalan que no equivalen a diagnóstico poblacional. |
| RNF-OBS-02/CA-01 | El sistema debería medir disponibilidad, errores por módulo, latencia de API, latencia LLM, bloqueos de filtros y uso de QR de forma agregada. |
| HU-ADMIN-03/CA-01 | Escenario: Visualizar métricas por período Dado que el administrador selecciona un rango de fechas Cuando abre el panel de métricas Entonces ve evaluaciones iniciadas/completadas, uso de simulador, QR generados/consultados, recursos y métricas técnicas LLM agregadas. |
| HU-ADMIN-03/CA-02 | Escenario: Protección de identidad Dado que el administrador visualiza métricas Cuando cambia filtros o periodo Entonces no recibe nombres, correos, textos libres ni respuestas individuales. |

## Superficies de edición propuestas

- `prisma/**`
- `apps/api/src/administration/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
