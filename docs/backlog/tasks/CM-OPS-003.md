# CM-OPS-003 — Implementar purga y retención técnica de demo

Bloque: F10. Estado inicial: **PLANIFICADO**. Estado final: **COMPLETADO**. Evidencia: `docs/evidencias/ops-003-data-retention-purge.md`.

## Preparación

Dependencias: [CM-IDN-012](CM-IDN-012.md), [CM-QRP-009](CM-QRP-009.md), [CM-SEC-005](CM-SEC-005.md), [CM-OPS-002](CM-OPS-002.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-PRI-05](../../03-requisitos-no-funcionales-campusmente.md), [RF-AUTH-08](../../02-requisitos-funcionales-campusmente.md), [HU-AUTH-05](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Jobs purga previews10 min idempotencia 24 h logs/auditoría 30 d backups 7 d; tratamiento ficha/resultados por solicitud y FK; borrar copia cifrada QR según política.

## Verificación de aceptación

Clock falso + DB real prueban límites y no borrar datos vigentes; solicitud refleja borrado real/integridad; política real pendiente.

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

- `scripts/**`
- `apps/api/**`
- `prisma/**`
- `docs/evidencias/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

- **Estado:** COMPLETADO.
- **Evidencia:** `docs/evidencias/ops-003-data-retention-purge.md`.
- **Motor Implementado:** `scripts/data-retention-purge.mjs` (previews 10 min, idempotencia 24 h, auditoría 30 d, respaldos 7 d, solicitudes de borrado y neutralización de copia cifrada QR con soporte nativo de reloj falso y CLI).
- **Política Documentada:** `docs/operacion/politica-purga-retencion-datos.md` (código POL-OPS-003-PUR, con nota de alcance pendiente de homologación institucional para producción real).
- **Pruebas Automatizadas:** `apps/api/test/data-retention-purge.api.spec.ts` (9/9 pasadas).
- **Siguiente tarea:** CM-OPS-004.
