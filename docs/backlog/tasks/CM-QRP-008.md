# CM-QRP-008 — Listar estado e historial de pases propios

Bloque: F5. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QRP-006](CM-QRP-006.md), [CM-QRP-007](CM-QRP-007.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-QR-07](../../02-requisitos-funcionales-campusmente.md), [RNF-AUD-03](../../03-requisitos-no-funcionales-campusmente.md), [HU-QR-06](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

GET mine/detail paginados sin token/hash/ciphertext/nonce/tag; mostrar fechas y transparencia de accesos propios según contrato.

## Verificación de aceptación

StudentB no ve lista/detalle; estados calculados; respuesta no expone material secreto.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-QR-07/CA-01 | Se muestra estado: borrador, activo, consultado, revocado o expirado. |
| RF-QR-07/CA-02 | Si fue consultado, se muestra fecha/hora y rol profesional autorizado, según política de transparencia. |
| RNF-AUD-03/CA-01 | Cada consulta de QR deberá registrar quién accedió, cuándo, qué resultado tuvo la validación y el identificador interno del pase, sin incluir el contenido personal completo en el log. |
| HU-QR-06/CA-01 | Escenario: Historial propio Dado que el estudiante tiene pases creados Cuando abre la lista de pases Entonces ve únicamente sus pases con estado, fecha de creación y vigencia. |
| HU-QR-06/CA-02 | Escenario: Pase consultado Dado que un psicólogo consultó un pase según política Cuando el estudiante revisa el estado Entonces puede ver que el pase fue consultado y la fecha/hora permitida por la política. |

## Superficies de edición propuestas

- `apps/api/src/qr/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
