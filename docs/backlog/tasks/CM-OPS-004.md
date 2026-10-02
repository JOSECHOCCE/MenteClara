# CM-OPS-004 — Rotar claves QR sin exponer tokens

Bloque: F10. Estado inicial: **PLANIFICADO**. Evidencia: ninguna.

## Preparación

Dependencias: [CM-QRP-009](CM-QRP-009.md), [CM-FND-006](CM-FND-006.md).

Gates: ninguno específico; aplicar controles del entorno y contratos. Véase [decisiones](../../22-decisiones-y-contratos-consolidados.md).

Fuentes: [RNF-SEC-08](../../03-requisitos-no-funcionales-campusmente.md), [RNF-SEC-09](../../03-requisitos-no-funcionales-campusmente.md).

Antes de código, confirmar que el contrato del flujo define DTO, roles/propiedad, estados, errores, idempotencia y UI. Si falta una decisión, registrar bloqueo específico; avanzar en trabajo independiente permitido. Adaptar rutas al repo observado y activar el plan ODD mediante el harness.

## Trabajo

Keyring backend keyId; recifrar pases vigentes o revocar explícitamente; no logs hash/token; prueba de recuperación y old-key retiro.

## Verificación de aceptación

Imagen disponible después de rotación prevista; token no cambia/TTL fijo; ausencia key falla segura.

## Criterios trazables originales

La relación siguiente es cobertura planificada del requisito. Cada criterio debe convertirse en caso verificable antes de cerrar; incluir variantes negativas y correcciones del documento 22. No significa que todas las subtareas de un requisito estén resueltas por esta tarjeta.

| ID criterio | Criterio original |
|---|---|
| RNF-SEC-08/CA-01 | El QR no contiene nombre, correo, puntajes ni texto clínico en texto plano. |
| RNF-SEC-08/CA-02 | Un token revocado o expirado no permite recuperar información. |
| RNF-SEC-08/CA-03 | Se prueban intentos de enumeración y modificación de token. |
| RNF-SEC-08/CA-04 | La consulta del QR requiere además un rol de psicólogo autenticado. |
| RNF-SEC-09/CA-01 | El repositorio no contiene archivos `.env` reales ni claves activas. |
| RNF-SEC-09/CA-02 | Los secretos se excluyen mediante `.gitignore`. |
| RNF-SEC-09/CA-03 | La CI/CD utiliza secretos protegidos, no variables visibles en código. |

## Superficies de edición propuestas

- `apps/api/src/qr/**`
- `scripts/**`
- `tests/**`
- `docs/operacion/**`

Las rutas son una propuesta para monorepo nuevo; restringirlas después de inspeccionar el repo. No autorizan borrar archivos existentes ni escribir secretos. Verificador independiente solo lee/ejecuta comprobaciones si el harness define ese rol.

## Cierre y continuidad

Registrar commit/candidato real si existe, comandos exactos, entorno, fecha, resultados/artefactos y criterios comprobados. Identificar mocks y dependencias externas. Actualizar estado y plan ODD real. Si verificación falla, corregir o dejar BLOQUEADO/EN_CURSO con evidencia; no marcar completado para continuar.
