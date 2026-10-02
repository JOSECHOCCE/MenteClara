# CM-QRP-007 — Revocar pase ACTIVE o CONSULTED

Bloque: F5. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QRP-006](CM-QRP-006.md), [CM-SEC-005](CM-SEC-005.md), [CM-IDN-011](CM-IDN-011.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-QR-06](../../02-requisitos-funcionales-campusmente.md), [HU-QR-05](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

POST revoke propietario; transacción/auditoría/idempotencia; revocación gana accesos posteriores; no borrar información ya vista.

## Verificación de aceptación

Revocación tras consulta deniega reopen/image/replay; ajeno denegado; repetir respuesta no reabre.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-QR-06/CA-01 | La revocación solicita confirmación. |
| RF-QR-06/CA-02 | Un QR revocado no puede ser consultado posteriormente. |
| RF-QR-06/CA-03 | La revocación se registra con fecha y hora. |
| HU-QR-05/CA-01 | Escenario: Revocación confirmada Dado que el estudiante posee un QR activo Cuando solicita revocarlo y confirma Entonces el sistema cambia su estado a revocado Y el token deja de permitir acceso al resumen. |
| HU-QR-05/CA-02 | Escenario: Consulta posterior Dado que un QR fue revocado Cuando un psicólogo intenta consultarlo Entonces el sistema deniega el acceso Y no revela información del resumen. |

## Superficies de edición propuestas

- `apps/api/src/qr/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
