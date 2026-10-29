# CM-QRP-008 — Evidencia: Listar y consultar detalle del pase QR propio

**Tarea**: CM-QRP-008  
**Bloque**: F5 — Ficha Privada y Pase QR Voluntario (Backend)  
**Branch**: `feature/f5-preparation-sheet-qr-pass`  
**Fecha**: 2026-10-29  
**Estado**: COMPLETADO  

---

## 1. Resumen de Implementación

En cumplimiento estricto de la especificación **S8** (RF-QR-05, RF-QR-08, RNF-SEC-04, RF-QR-07, RNF-AUD-03, HU-QR-06) y las decisiones consolidadas en DOC-22 §117 y DOC-10 §12.8-12.9:

1. **Listado de Pases Propios (`GET /qr-passes/mine`)**:
   - Paginación robusta mediante `ListQrPassesQueryDto` (`page`, `pageSize`, `total`, `totalPages`) validada con `listQrPassesQuerySchema`.
   - **Anti-IDOR estricto (S8)**: El listado filtra única y exclusivamente por `userId = authenticatedUser.id`. `StudentB` jamás visualiza ni recibe metadatos de los pases de `StudentA`.
   - **Estados dinámicamente resueltos (S8)**: Cada elemento del listado calcula su estado en tiempo real contra el reloj del servidor mediante `resolveQrPassStatus`. Si `now >= expiresAt`, transiciona dinámicamente a `EXPIRED`; si fue revocado, preserva inmutablemente su estado `REVOKED`.
   - Incluye conteo de campos autorizados (`sharedFieldCount`) y lista de campos compartibles seleccionados (`sharedFields`).

2. **Consulta de Detalle Propio (`GET /qr-passes/:id`)**:
   - Resuelve el pase y su proyección congelada vinculada (`include: { preview: true }`).
   - Anti-IDOR: Si un usuario ajeno (`StudentB`) intenta acceder al detalle del pase de `StudentA`, es denegado con HTTP 403 `ForbiddenException` (`OWNERSHIP_VIOLATION_IDOR`).
   - Retorna 404 `NotFoundException` (`QR_PASS_NOT_FOUND`) si el pase no existe.
   - Retorna `QrPassDetailDto` con la proyección inmutable y campos autorizados.

3. **Garantía Categórica de Cero Exposición de Material Secreto (S8)**:
   - Conforme a DOC-10 §12.8 y §12.9: el backend no expone el token ni secretos criptográficos en listados ni detalles.
   - Validador puro en contratos `assertPassHasNoSecretMaterial()`: Rechaza cualquier DTO que contenga directa o anidadamente:
     - `token`
     - `tokenHash` / `token_hash`
     - `ciphertext`
     - `nonce`
     - `tag`
     - `keyId` / `key_id`
     - `secret` / `privateKey`
   - Ambas operaciones (`listPasses` y `getPass`) ejecutan este validador antes de retornar datos al cliente.

---

## 2. Endpoints Implementados / Actualizados

| Método | Ruta | Rol Requerido | Descripción |
|---|---|---|---|
| `GET` | `/qr-passes/mine` | `STUDENT` | Lista pases propios paginados con estados calculados y sin exponer secretos criptográficos (S8). |
| `GET` | `/qr-passes/:id` | `STUDENT` | Consulta detalle del pase propio con proyección congelada y verificación Anti-IDOR (S8). |

---

## 3. Superficies Modificadas

| Superficie | Tipo | Descripción |
|---|---|---|
| `packages/contracts/src/qr-pass.ts` | Modificado | Interfaces `QrPassDetailDto`, `QrPassListItemDto`, `QrPassListResponseDto` y validador puro `assertPassHasNoSecretMaterial` con lista `PASS_FORBIDDEN_SECRET_FIELDS`. |
| `packages/contracts/src/qr-pass.spec.ts` | Modificado | 5 nuevas pruebas unitarias para `assertPassHasNoSecretMaterial` (detección de token, ciphertext, nonce, tag, hashes y objetos anidados contaminados). |
| `apps/api/src/qr/dto/qr-pass.dto.ts` | Modificado | Esquema Zod `listQrPassesQuerySchema` y tipo `ListQrPassesQueryDto`. |
| `apps/api/src/qr/qr-pass.service.ts` | Modificado | Método `listPasses` con paginación, cálculo de estados dinámicos y Anti-IDOR, y actualización de `getPass` para incluir proyección congelada y sanitización estricta. |
| `apps/api/src/qr/qr-pass.service.spec.ts` | Modificado | 6 nuevas pruebas unitarias para `listPasses` (Anti-IDOR, paginación, cálculo dinámico de `EXPIRED`, no filtración de secretos) y `getPass` (proyección, Anti-IDOR y cero secretos). |
| `apps/api/src/qr/qr-pass.controller.ts` | Modificado | Endpoint `GET /qr-passes/mine` declarado antes de rutas paramétricas con validación Zod de paginación. |
| `apps/api/src/qr/qr-pass.controller.spec.ts` | Modificado | 1 nueva prueba unitaria para delegación de `GET /qr-passes/mine` en controlador. |

---

## 4. Pruebas y Cobertura

- **Pruebas anteriores (Bloque F5)**: 139 pruebas (69 en contracts + 70 en api).
- **Nuevas pruebas añadidas**: 12 pruebas (5 en contracts + 7 en api).
- **Total acumulado**: 151 pruebas (74 en contracts + 77 en api).
- **Resultado pass/fail**: 151/151 pasando (0 fallos).
- **Typecheck**: Limpio en `@campusmente/contracts` y `@campusmente/api` (`tsc --noEmit` exit code 0).
