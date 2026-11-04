# CM-ADM-005 — Exportar CSV protegido y auditable

Bloque: F8. Estado: **COMPLETADO**. Evidencia: [adm-005-secure-auditable-csv-export.md](../../evidencias/adm-005-secure-auditable-csv-export.md).

## Preparación

Dependencias: [CM-ADM-003](CM-ADM-003.md), [CM-SEC-004](CM-SEC-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-ADMIN-05](../../02-requisitos-funcionales-campusmente.md), [HU-ADMIN-06](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

GET /admin/metrics/export.csv con mismos filtros/supresión que panel, no-store, esquema estable y celdas sin fórmulas ejecutables.

## Verificación de aceptación

CSV equivale al panel permitido; no identificadores/textos; exportación auditable y roles denegados.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-ADMIN-05/CA-01 | La exportación excluye identificadores personales y textos libres. |
| RF-ADMIN-05/CA-02 | El sistema registra la exportación. |
| HU-ADMIN-06/CA-01 | Escenario: Exportación segura Dado que el administrador filtró métricas agregadas Cuando solicita exportación CSV Entonces el archivo contiene únicamente datos agregados permitidos Y el sistema registra el evento de exportación. |

## Superficies de edición propuestas

- `apps/api/src/administration/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
