# CM-IDN-013 — Construir gestión propia de privacidad y cuenta

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-IDN-010](CM-IDN-010.md), [CM-IDN-011](CM-IDN-011.md), [CM-IDN-012](CM-IDN-012.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-AUTH-07](../../02-requisitos-funcionales-campusmente.md), [RF-AUTH-08](../../02-requisitos-funcionales-campusmente.md), [RNF-USE-04](../../03-requisitos-no-funcionales-campusmente.md), [HU-AUTH-05](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Pantalla consentimientos, efectos de revocar, confirmaciones de desactivación/borrado y estado de solicitud; explicar revocación no borra lo ya visto.

## Verificación de aceptación

Cancelación no altera cuenta; confirmación ejecuta endpoint correcto; no confundir cuenta inactiva con purga completada.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-AUTH-07/CA-01 | La revocación indica claramente qué funciones quedarán deshabilitadas. |
| RF-AUTH-07/CA-02 | Al revocar consentimiento de QR, los pases activos se revocan o quedan inaccesibles. |
| RF-AUTH-07/CA-03 | La operación queda registrada en auditoría. |
| RF-AUTH-08/CA-01 | El sistema solicita confirmación explícita. |
| RF-AUTH-08/CA-02 | La cuenta desactivada no puede iniciar sesión. |
| RF-AUTH-08/CA-03 | El sistema informa qué datos se eliminan, anonimizarán o conservarán por motivos justificados. |
| RNF-USE-04/CA-01 | El usuario deberá poder revisar decisiones sensibles antes de confirmarlas: envío de evaluación, creación de QR, campos a compartir, revocación y eliminación. |
| HU-AUTH-05/CA-01 | Escenario: Revocar consentimiento de QR Dado que el estudiante tiene consentimiento vigente y pases activos Cuando revoca el consentimiento para compartir información Entonces el sistema informa los efectos Y revoca o bloquea los pases activos según la política. |
| HU-AUTH-05/CA-02 | Escenario: Solicitar desactivación Dado que el estudiante tiene una cuenta activa Cuando confirma una solicitud de desactivación Entonces el sistema desactiva el acceso Y muestra el tratamiento previsto para sus datos según la política vigente. |

## Superficies de edición propuestas

- `apps/web/app/**`
- `tests/e2e/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
