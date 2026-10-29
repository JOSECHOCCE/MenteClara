# Evidencia de Implementación — CM-QRP-009: Servir imagen PNG del pase QR con cabeceras de no almacenamiento

## Metadatos
- **Tarea**: CM-QRP-009
- **Bloque**: F5 — Ficha Privada y Pase QR Voluntario (Backend)
- **Especificación**: S9 ("Nuevo login recupera PNG con mismo token; revocado/expirado/ajeno falla; Cache-Control no-store comprobado (RF-QR-05, RF-QR-08, RNF-SEC-04, RNF-SEC-07)")
- **Fecha**: 2026-10-29
- **Rama**: `feature/f5-preparation-sheet-qr-pass`
- **Ruta de implementación**: `inline` (ODD)

---

## 1. Alcance y Trazabilidad

En cumplimiento de **RF-QR-05**, **RF-QR-08**, **RNF-SEC-04**, **RNF-SEC-07** y **DOC-22 §69, §117, §125**:
- **Endpoint**: `GET /qr-passes/:id/image` expuesto en `QrPassController` con protección de rol `STUDENT` y validación de propiedad.
- **Cabeceras de no almacenamiento (RNF-SEC-07)**:
  - `Cache-Control: no-store, no-cache, must-revalidate, private`
  - `Pragma: no-cache`
  - `Expires: 0`
  - `Content-Type: image/png`
- **Conservación de identidad y TTL (S9)**:
  - En un nuevo login o sesión posterior, el estudiante recupera la imagen PNG del código QR que contiene **exactamente el mismo token opaco original**, descifrado mediante AES-256-GCM (`qrCryptoService.decryptToken`).
  - No se regenera el token ni se reinicia la fecha de vencimiento (`expiresAt`); se preserva la vigencia original de 7 días.
- **Salvaguardas de ciclo de vida (DOC-22 §69, §117)**:
  - Si el pase está en estado `REVOKED`, el endpoint deniega el acceso con HTTP 410 `GoneException` (`QR_PASS_REVOKED: Este pase ya no está disponible.`).
  - Si el pase ha expirado según el reloj del servidor (`now >= expiresAt`), deniega con HTTP 410 `GoneException` (`QR_PASS_EXPIRED: Este pase ya no está vigente.`).
  - Si el pase está en estado `CONSULTED` pero sigue vigente en el tiempo, se permite recuperar la imagen PNG para fines operativos del estudiante (DOC-22 §69).
- **Anti-IDOR estricto (RNF-SEC-04)**:
  - Si un usuario `StudentB` intenta consultar la imagen de un pase que pertenece a `StudentA`, se deniega inmediatamente con HTTP 403 `ForbiddenException` (`OWNERSHIP_VIOLATION_IDOR: No tienes permiso para acceder a este pase QR.`).
- **Resiliencia criptográfica (DOC-22 §69)**:
  - Si el motor criptográfico carece de clave de descifrado o falla de manera controlada, se propaga HTTP 503 `ServiceUnavailableException`.
- **Aislamiento de PII y datos de salud (RNF-SEC-01, RNF-SEC-03, DOC-22 §125)**:
  - El código QR renderiza exclusivamente el token opaco aleatorio (32 bytes de entropía en base64url/hex). La imagen PNG no contiene nombres, identificadores, puntuaciones clínicas ni notas de preparación.

---

## 2. Artefactos Modificados y Creados

1. `packages/contracts/src/qr-pass.ts`:
   - Definición de constante canónica `NO_STORE_CACHE_HEADERS` (`Cache-Control`, `Pragma`, `Expires`).
   - Validador puro `assertNoStoreHeaders` con comprobación de directivas e insensibilidad a mayúsculas/minúsculas.
2. `packages/contracts/src/qr-pass.spec.ts`:
   - 5 nuevas pruebas unitarias para `NO_STORE_CACHE_HEADERS` y `assertNoStoreHeaders`.
3. `apps/api/src/qr/qr-pass.service.ts`:
   - Implementación de `getPassQrImage(userId, passId, now)` con validación de existencia (404), Anti-IDOR (403), ciclo de vida/expiración (410), descifrado de token con AES-256-GCM y generación de buffer PNG vía `QRCode.toBuffer`.
4. `apps/api/src/qr/qr-pass.controller.ts`:
   - Endpoint `@Get(":id/image")` retornando `StreamableFile` y configurando cabeceras `no-store` canónicas.
5. `apps/api/src/qr/qr-pass.service.spec.ts`:
   - 7 nuevas pruebas unitarias cubriendo login posterior con token idéntico, 404, Anti-IDOR 403, 410 revocado, 410 expirado, 503 motor criptográfico y pases `CONSULTED`.
6. `apps/api/src/qr/qr-pass.controller.spec.ts`:
   - 1 nueva prueba unitaria verificando delegación, StreamableFile y cabeceras `no-store` validadas con `assertNoStoreHeaders`.

---

## 3. Métricas de Pruebas (Preferencia #451)

- **Pruebas anteriores**: 151 pruebas pasando (74 en contracts + 77 en api).
- **Nuevas pruebas añadidas**: 13 pruebas (5 en contracts + 8 en api).
- **Total acumulado**: 164 pruebas (79 en contracts + 85 en api).
- **Resultado pass/fail**: 164/164 pasando (0 fallos).
- **Typecheck**: 100% limpio en `@campusmente/contracts` y `@campusmente/api` (`tsc --noEmit` exit code 0).
