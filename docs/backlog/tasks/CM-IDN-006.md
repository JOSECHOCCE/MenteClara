# CM-IDN-006 — Conectar correo capturado de demo

Bloque: F1. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-FND-006](CM-FND-006.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RF-AUTH-04](../../02-requisitos-funcionales-campusmente.md), [HU-AUTH-03](../../05-historias-de-usuario-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Implementar puerto correo y adaptador local capturado; plantillas mínimas de reset sin datos de salud; proveedor externo queda elección operativa.

## Verificación de aceptación

Mensaje demo llega al capturador; fallos no revelan existencia de cuenta y no imprimen token en log.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RF-AUTH-04/CA-01 | El sistema no revela si un correo existe o no en mensajes públicos. |
| RF-AUTH-04/CA-02 | El enlace o token de restablecimiento tiene vigencia limitada. |
| RF-AUTH-04/CA-03 | Una contraseña restablecida invalida los tokens de recuperación usados. |
| HU-AUTH-03/CA-01 | Escenario: Solicitud de recuperación Dado que una persona ingresa un correo en el formulario de recuperación Cuando envía la solicitud Entonces el sistema muestra una respuesta genérica Y si la cuenta existe, envía un enlace de vigencia limitada. |
| HU-AUTH-03/CA-02 | Escenario: Token expirado Dado que el usuario abre un enlace de restablecimiento vencido Cuando intenta definir una nueva contraseña Entonces el sistema rechaza la operación Y permite solicitar un nuevo enlace. |

## Superficies de edición propuestas

- `apps/api/src/identity/**`
- `docker-compose.yml`
- `tests/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
