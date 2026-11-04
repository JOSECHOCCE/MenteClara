# CM-ADM-004 — Construir dashboard agregado

Bloque: F8. Estado: **COMPLETADO**. Evidencia: [adm-004-aggregated-dashboard-view-model.md](../../evidencias/adm-004-aggregated-dashboard-view-model.md).

## Preparación

Dependencias: [CM-ADM-003](CM-ADM-003.md), [CM-FND-011](CM-FND-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-ADMIN-03](../../02-requisitos-funcionales-campusmente.md), [HU-ADMIN-03](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Panel de todas métricas mínimas con definición/período/casos suprimidos; mostrar cobertura de datos, no certeza clínica.

## Verificación de aceptación

UI reproduce payload agregado; grupos ocultos no se vuelven cero; admin no obtiene detalle individual.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-ADMIN-03/CA-01 | Los indicadores no muestran respuestas individuales ni permiten reidentificar fácilmente a un estudiante. |
| RF-ADMIN-03/CA-02 | El período de consulta se puede seleccionar. |
| RF-ADMIN-03/CA-03 | Las métricas señalan que no equivalen a diagnóstico poblacional. |
| HU-ADMIN-03/CA-01 | Escenario: Visualizar métricas por período Dado que el administrador selecciona un rango de fechas Cuando abre el panel de métricas Entonces ve evaluaciones iniciadas/completadas, uso de simulador, QR generados/consultados, recursos y métricas técnicas LLM agregadas. |
| HU-ADMIN-03/CA-02 | Escenario: Protección de identidad Dado que el administrador visualiza métricas Cuando cambia filtros o periodo Entonces no recibe nombres, correos, textos libres ni respuestas individuales. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
