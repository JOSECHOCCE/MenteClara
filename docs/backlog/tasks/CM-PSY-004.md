# CM-PSY-004 — Auditar consultas e intentos sin FK inventada

Bloque: F6. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-PSY-003](CM-PSY-003.md), [CM-SEC-004](CM-SEC-004.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-PSY-05](../../02-requisitos-funcionales-campusmente.md), [RNF-AUD-03](../../03-requisitos-no-funcionales-campusmente.md), [HU-PSY-03](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Accesos QR conocido en qr_pass_accesses; token desconocido auditoría general sin token/FK falsa; resultado/actor/fecha mínimos.

## Verificación de aceptación

Consulta exitosa/fallida registra categoría; ningún log contiene ficha/token; admin ve solo auditoría minimizada.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-PSY-05/CA-01 | Se registra usuario profesional, fecha/hora, resultado y pase consultado. |
| RF-PSY-05/CA-02 | Los registros son visibles solo a roles autorizados. |
| RNF-AUD-03/CA-01 | Cada consulta de QR deberá registrar quién accedió, cuándo, qué resultado tuvo la validación y el identificador interno del pase, sin incluir el contenido personal completo en el log. |
| HU-PSY-03/CA-01 | Escenario: Auditoría de consulta exitosa Dado que un psicólogo consulta un QR válido Cuando el resumen se muestra Entonces el sistema registra profesional, fecha, hora, pase y resultado Sin guardar el contenido completo del resumen dentro del log. |
| HU-PSY-03/CA-02 | Escenario: Auditoría de intento inválido Dado que un psicólogo intenta usar un token inválido Cuando la consulta falla Entonces el sistema registra el evento técnico relevante Sin revelar si el pase existió. |

## Superficies de edición propuestas

- `apps/api/src/professional/**`
- `apps/api/src/audit/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
