# CM-IDN-007 — Implementar recuperación y confirmación de contraseña

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-IDN-003](CM-IDN-003.md), [CM-IDN-006](CM-IDN-006.md), [CM-SEC-006](CM-SEC-006.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-AUTH-04](../../02-requisitos-funcionales-campusmente.md), [RNF-SEC-02](../../03-requisitos-no-funcionales-campusmente.md), [HU-AUTH-03](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Persistir hash reset_token expiración y consumedAt; request genérica y confirm de un uso; invalidar sesiones previas.

## Verificación de aceptación

Token vencido/usado/concurrente falla; contraseña nueva funciona y sesión antigua queda invalidada; correo desconocido respuesta equivalente.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-AUTH-04/CA-01 | El sistema no revela si un correo existe o no en mensajes públicos. |
| RF-AUTH-04/CA-02 | El enlace o token de restablecimiento tiene vigencia limitada. |
| RF-AUTH-04/CA-03 | Una contraseña restablecida invalida los tokens de recuperación usados. |
| RNF-SEC-02/CA-01 | La base de datos no contiene contraseñas originales. |
| RNF-SEC-02/CA-02 | El flujo de recuperación usa tokens temporales de un solo uso. |
| RNF-SEC-02/CA-03 | Los logs no contienen contraseñas ni tokens de restablecimiento. |
| HU-AUTH-03/CA-01 | Escenario: Solicitud de recuperación Dado que una persona ingresa un correo en el formulario de recuperación Cuando envía la solicitud Entonces el sistema muestra una respuesta genérica Y si la cuenta existe, envía un enlace de vigencia limitada. |
| HU-AUTH-03/CA-02 | Escenario: Token expirado Dado que el usuario abre un enlace de restablecimiento vencido Cuando intenta definir una nueva contraseña Entonces el sistema rechaza la operación Y permite solicitar un nuevo enlace. |

## Superficies de edición propuestas

- `apps/api/src/identity/**`
- `prisma/**`
- `packages/contracts/**`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
