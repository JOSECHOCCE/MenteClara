# CM-IDN-011 — Revocar consentimiento y cascadas de acceso

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-IDN-009](CM-IDN-009.md), [CM-SEC-005](CM-SEC-005.md).

Gates: DEC-P03. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-AUTH-07](../../02-requisitos-funcionales-campusmente.md), [HU-AUTH-05](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Revocar código explícito; QR revoca ACTIVE/CONSULTED en operación consistente; LLM impide llamadas futuras; general bloquea tratamientos sujetos.

## Verificación de aceptación

Pase ya consultado deja de abrir/descargar tras revocación; replay no filtra; historial de revocación auditable.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-AUTH-07/CA-01 | La revocación indica claramente qué funciones quedarán deshabilitadas. |
| RF-AUTH-07/CA-02 | Al revocar consentimiento de QR, los pases activos se revocan o quedan inaccesibles. |
| RF-AUTH-07/CA-03 | La operación queda registrada en auditoría. |
| HU-AUTH-05/CA-01 | Escenario: Revocar consentimiento de QR Dado que el estudiante tiene consentimiento vigente y pases activos Cuando revoca el consentimiento para compartir información Entonces el sistema informa los efectos Y revoca o bloquea los pases activos según la política. |
| HU-AUTH-05/CA-02 | Escenario: Solicitar desactivación Dado que el estudiante tiene una cuenta activa Cuando confirma una solicitud de desactivación Entonces el sistema desactiva el acceso Y muestra el tratamiento previsto para sus datos según la política vigente. |

## Superficies de edición propuestas

- `apps/api/src/identity/**`
- `apps/api/src/qr/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
