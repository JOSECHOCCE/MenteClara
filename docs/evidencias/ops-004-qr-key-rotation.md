# Evidencia de Verificación: Tarea CM-OPS-004 (Rotación de Claves QR y Keyring Backend)

**Identificador:** CM-OPS-004  
**Bloque:** F10 — Operación, Despliegue y Manuales  
**Especificación:** S4 (*"Imagen disponible después de rotación prevista; token no cambia/TTL fijo; ausencia key falla segura (CM-OPS-004)"*)  
**Requisitos Trazables:** RNF-SEC-08 (CA-01..04), RNF-SEC-09 (CA-01..03), RNF-DISP-01  
**Fecha:** 2026-11-04  
**Rama:** `feature/f10-operations-deployment`

---

## 1. Comandos de Verificación Ejecutados

### A. Ejecución de la Suite Automatizada de Rotación de Claves QR
```bash
$ pnpm --filter @campusmente/api test test/qr-key-rotation.api.spec.ts
```
**Resultado:**
- 1 archivo de prueba pasado (`test/qr-key-rotation.api.spec.ts`).
- 8 pruebas aprobadas (8/8) en 6.95s.
- Verificaciones automatizadas cubiertas:
  1. `S4/CA-01`: Keyring multiclave backend: soporte para múltiples claves simultáneas (`keyring.set(keyId, keyBuf)`), descifrado transparente de distintas generaciones y designación dinámica de clave primaria activa.
  2. `S4/CA-02`: Función `normalizeAesKey`: normalización determinista a 32 bytes exactos desde buffers y cadenas hexadecimales de 64 caracteres.
  3. `S4/CA-03`: Re-cifrado en caliente (`reencryptQrPasses`): migra pases de `k-old` a `k-new` manteniendo estrictamente invariantes el token opaco, el hash SHA-256 (`tokenHash`) y el TTL fijo (`expiresAt`).
  4. `S4/CA-04`: Filtrado seguro de pases obsoletos: pases expirados o revocados son omitidos de forma segura sin re-cifrado redundante.
  5. `S4/CA-05`: Modo dry-run: simula el re-cifrado y cuantifica candidatos sin alterar los registros en la base de datos.
  6. `S4/CA-06`: Disponibilidad continua de la imagen QR (PNG): la imagen renderizada antes y después de la rotación es binariamente idéntica y contiene el mismo token opaco.
  7. `S4/CA-07`: Ausencia de clave falla seguro (DOC-22 §69): al retirar una clave antigua (*old-key retiro*), cualquier intento de descifrado arroja `503 ServiceUnavailableException` (`QR_CRYPTO_KEY_UNAVAILABLE`) sin filtrar secretos, tokens ni trazas de error.
  8. `S4/CA-08`: Procedimiento operacional formal (`PROC-OPS-004-KEY`) documentado en `docs/operacion/procedimiento-rotacion-claves-qr.md`.

### B. Ejecución de la Suite Unitaria de Criptografía QR
```bash
$ pnpm --filter @campusmente/api test src/qr/qr-crypto.service.spec.ts
```
**Resultado:**
- 7 pruebas aprobadas (7/7) en 14.47s.

### C. Verificación de la Interfaz CLI de Rotación de Claves
```bash
$ node scripts/rotate-qr-keys.mjs --help
```
**Resultado:**
- Interfaz CLI funcional con opciones `--from-key-id`, `--to-key-id`, `--old-key`, `--new-key`, `--as-of`, `--dry-run`.

### D. Verificación de Integridad de Fronteras Arquitectónicas
```bash
$ node scripts/check-boundaries.mjs
```
**Resultado:**
- `[OK] Límites arquitectónicos respetados: dominio aislado de infraestructura.`

### E. Escaneo de Secretos y Control de Fugas
```bash
$ node scripts/scan-secrets.mjs
```
**Resultado:**
- `[OK] Ningún archivo .env real rastreado en Git (solo .env.example autorizados).`
- `[OK] Los bundles estáticos del frontend (.next/static) no contienen secretos.`
- `[OK] Cero fugas de secretos detectadas.`

---

## 2. Artefactos Implementados

1. **Keyring Multiclave en Servicio Criptográfico**:
   - [`apps/api/src/qr/qr-crypto.service.ts`](../../apps/api/src/qr/qr-crypto.service.ts):
     - Soporta mapa en memoria `keyring: Map<string, Buffer>` y clave primaria `primaryKeyId`.
     - Carga claves vía JSON `QR_KEYRING` o variables estándar `QR_KEY_ID` / `QR_ENCRYPTION_KEY`.
     - Métodos de gestión: `addKey`, `setPrimaryKey`, `removeKey`, `hasKey`, `getKeyIds`, `getPrimaryKeyId`.
     - Fallo seguro con `503 Service Unavailable` (`QR_CRYPTO_KEY_UNAVAILABLE`) cuando la clave requerida por el pase no está disponible en el keyring.

2. **Motor Operacional de Rotación y Re-cifrado**:
   - [`scripts/rotate-qr-keys.mjs`](../../scripts/rotate-qr-keys.mjs):
     - Re-cifra pases vigentes de una clave a otra con generación de nuevos nonces (12 bytes) y tags de autenticación (16 bytes).
     - Comprobación bidireccional inmediata de descifrado antes de persistir cambios.
     - Preservación estricta de `token`, `tokenHash` y `expiresAt`.
     - Sanitización absoluta de logs: prohíbe registrar tokens, hashes o claves criptográficas.

3. **Procedimiento Operacional Formal**:
   - [`docs/operacion/procedimiento-rotacion-claves-qr.md`](../../docs/operacion/procedimiento-rotacion-claves-qr.md):
     - Código: `PROC-OPS-004-KEY`.
     - Protocolo de rotación programada en 4 fases (Aprovisionamiento, Re-cifrado en caliente, Verificación y Retiro de clave antigua).
     - Políticas de fallo seguro y mitigación de fugas (RNF-SEC-08, RNF-SEC-09).

4. **Suite de Pruebas Automatizadas**:
   - [`apps/api/test/qr-key-rotation.api.spec.ts`](../../apps/api/test/qr-key-rotation.api.spec.ts):
     - 8 pruebas de integración y verificación de invariantes criptográficos.

---

## 3. Declaración de Riesgo
`Risk: none`  
*(Se mejoró el servicio criptográfico `QrCryptoService` con un Keyring backend multiclave manteniendo total compatibilidad hacia atrás, se creó el script operacional `scripts/rotate-qr-keys.mjs`, se formalizó el procedimiento `PROC-OPS-004-KEY` y se añadió una suite de pruebas aislada. No se modificaron esquemas de persistencia existentes ni contratos de la API).*

