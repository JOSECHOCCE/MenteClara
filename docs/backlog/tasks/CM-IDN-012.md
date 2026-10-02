# CM-IDN-012 — Implementar solicitud de desactivación y eliminación demo

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-IDN-005](CM-IDN-005.md), [CM-IDN-011](CM-IDN-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-AUTH-08](../../02-requisitos-funcionales-campusmente.md), [RNF-PRI-05](../../03-requisitos-no-funcionales-campusmente.md), [HU-AUTH-05](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

POST /auth/me/deactivation y POST /auth/me/deletion-requests; confirmación explícita; preservar integridad/auditoría según política demo y registrar tratamiento.

## Verificación de aceptación

Desactivar invalida sesiones/QR y no permite login; solicitud de borrado rastreable; no afirmar eliminación física hasta terminar tarea de purga.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-AUTH-08/CA-01 | El sistema solicita confirmación explícita. |
| RF-AUTH-08/CA-02 | La cuenta desactivada no puede iniciar sesión. |
| RF-AUTH-08/CA-03 | El sistema informa qué datos se eliminan, anonimizarán o conservarán por motivos justificados. |
| RNF-PRI-05/CA-01 | La política se documenta antes de piloto con datos reales. |
| RNF-PRI-05/CA-02 | Las solicitudes de eliminación/desactivación se registran. |
| RNF-PRI-05/CA-03 | Los backups, si existen, tienen una política de retención definida. |
| HU-AUTH-05/CA-01 | Escenario: Revocar consentimiento de QR Dado que el estudiante tiene consentimiento vigente y pases activos Cuando revoca el consentimiento para compartir información Entonces el sistema informa los efectos Y revoca o bloquea los pases activos según la política. |
| HU-AUTH-05/CA-02 | Escenario: Solicitar desactivación Dado que el estudiante tiene una cuenta activa Cuando confirma una solicitud de desactivación Entonces el sistema desactiva el acceso Y muestra el tratamiento previsto para sus datos según la política vigente. |

## Superficies de edición propuestas

- `apps/api/src/identity/**`
- `prisma/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
