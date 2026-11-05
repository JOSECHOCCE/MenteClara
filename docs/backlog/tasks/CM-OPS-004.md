# CM-OPS-004 — Rotar claves QR sin exponer tokens

Bloque: F10. Estado inicial: **PLANIFICADO**. Estado final: **COMPLETADO**. Evidencia: `docs/evidencias/ops-004-qr-key-rotation.md`.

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

- **Estado:** COMPLETADO.
- **Evidencia:** `docs/evidencias/ops-004-qr-key-rotation.md`.
- **Keyring Backend Implementado:** `apps/api/src/qr/qr-crypto.service.ts` (almacén multiclave en memoria, carga vía `QR_KEYRING` o variables unitarias, fallo seguro 503 `QR_CRYPTO_KEY_UNAVAILABLE` ante claves ausentes).
- **Motor de Rotación:** `scripts/rotate-qr-keys.mjs` (re-cifrado en caliente de pases vigentes preservando token, hash SHA-256 y TTL original, con interfaz CLI y modo dry-run).
- **Procedimiento Operacional:** `docs/operacion/procedimiento-rotacion-claves-qr.md` (código PROC-OPS-004-KEY, protocolo en 4 fases y ensayo de retiro de old-key).
- **Pruebas Automatizadas:** `apps/api/test/qr-key-rotation.api.spec.ts` (8/8 pasadas) y `apps/api/src/qr/qr-crypto.service.spec.ts` (7/7 pasadas).
- **Siguiente tarea:** CM-OPS-005.
