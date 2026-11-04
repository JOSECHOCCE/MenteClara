# CM-ADM-007 — Consultar auditoría con filtros minimizados

Bloque: F8. Estado: **COMPLETADO**. Evidencia: [adm-007-admin-audit-without-clinical-data.md](../../evidencias/adm-007-admin-audit-without-clinical-data.md).

## Preparación

Dependencias: [CM-SEC-004](CM-SEC-004.md), [CM-IDN-005](CM-IDN-005.md), [CM-PSY-004](CM-PSY-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-ADMIN-04](../../02-requisitos-funcionales-campusmente.md), [HU-ADMIN-04](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

GET audit-events con rango/tipo/actor autorizado y paginación; profesional solo accesos propios donde permitido.

## Verificación de aceptación

Admin no ve cuerpo de ficha; query ajena no filtra identidad excesiva; salida sin secretos.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-ADMIN-04/CA-01 | Los registros se filtran por fecha, tipo y actor cuando corresponda. |
| RF-ADMIN-04/CA-02 | La auditoría no revela contenido sensible innecesario. |
| HU-ADMIN-04/CA-01 | Escenario: Filtrar auditoría Dado que existen eventos registrados Cuando el administrador filtra por fecha, tipo o actor Entonces el sistema muestra eventos autorizados correspondientes Sin revelar texto personal ni respuestas clínicas completas. |
| HU-ADMIN-04/CA-02 | Escenario: Integridad Dado que un administrador ordinario visualiza auditoría Cuando intenta modificar o borrar un evento Entonces el sistema no ofrece ni permite esa operación. |

## Superficies de edición propuestas

- `apps/api/src/administration/**`
- `apps/web/app/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
