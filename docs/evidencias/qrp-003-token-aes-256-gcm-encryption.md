# CM-QRP-003 — Evidencia: Cifrar token y payload QR con AES-256-GCM

**Tarea**: CM-QRP-003  
**Bloque**: F5 — Ficha Privada y Pase QR Voluntario (Backend)  
**Branch**: `feature/f5-preparation-sheet-qr-pass`  
**Fecha**: 2026-10-29  
**Estado**: COMPLETADO  

---

## 1. Resumen de Implementación

En cumplimiento estricto de la especificación **S4** (RF-QR-04, RF-QR-08, RNF-SEC-01, RNF-SEC-08, RNF-SEC-10) y las directrices de seguridad de DOC-22 §111 y §125, se implementó el motor de generación de tokens opacos y cifrado autenticado **AES-256-GCM** para el pase QR.

1. **Token Opaco de 32 Bytes (256 bits de entropía) y Aislamiento de PII (RF-QR-04/CA-01..03, RNF-SEC-08/CA-01)**:
   - `generateQrToken()` genera 32 bytes criptográficamente aleatorios utilizando `crypto.randomBytes(32)` codificados en `base64url`.
   - **Garantía de no PII ni datos de salud**: la función pura `assertTokenContainsNoPiiOrHealthData()` valida que la decodificación o inspección del token jamás revele identidades de usuario, correos, puntajes ni terminología clínica.
   - El token es puramente opaco y no predecible.

2. **Indexación y Búsqueda por Hash SHA-256 (DOC-22 §125)**:
   - Función `hashQrToken()` genera un hash determinista SHA-256 de 64 caracteres hexadecimales para persistencia en base de datos (`token_hash`).
   - El escaneo profesional realiza el lookup exclusivamente mediante el hash; el token en texto plano nunca se indexa ni se expone en listados o URLs públicas.
   - Comparación en tiempo constante con `crypto.timingSafeEqual()` para prevenir ataques de temporización.

3. **Cifrado Autenticado AES-256-GCM (DOC-22 §111, S4)**:
   - Clave simétrica de 32 bytes (256 bits) validada estrictamente por `assertValidQrKey()`.
   - Nonce único de 12 bytes (96 bits) generado aleatoriamente para cada operación de cifrado (estándar NIST SP 800-38D), garantizando que jamás se reutilice un nonce.
   - Tag de autenticación de 16 bytes (128 bits) para asegurar integridad y autenticidad del ciphertext.
   - **Clave inválida rechazada**: si se intenta descifrar con una clave distinta, si el auth tag fue corrompido, o si el ciphertext fue manipulado, el descifrado falla inmediatamente arrojando `AUTH_FAILED`.

4. **Salvaguarda de Claves y Disponibilidad (DOC-22 §69)**:
   - En caso de ausencia o configuración inválida de la clave simétrica, el servicio responde de forma segura arrojando `503 ServiceUnavailableException` (`QR_CRYPTO_KEY_UNAVAILABLE`).

5. **Salvaguarda de No-Logueado de Canarios y Secretos (S4 / RNF-SEC-01, RNF-SEC-10)**:
   - Función `sanitizeLogString()` detecta y enmascara tokens canarios y ciphertexts en cadenas de texto dirigidas a logs técnicos o eventos de auditoría, previniendo su filtración accidental.

---

## 2. Superficies Modificadas

| Superficie | Tipo | Descripción |
|---|---|---|
| `packages/contracts/src/qr-crypto.ts` | Nuevo | Contratos puros, constantes (`QR_TOKEN_BYTES`, `QR_GCM_NONCE_BYTES`, `QR_GCM_TAG_BYTES`), funciones `generateQrToken`, `hashQrToken`, `assertTokenContainsNoPiiOrHealthData`, `assertValidQrKey`, `encryptAes256Gcm`, `decryptAes256Gcm`, `sanitizeLogString`. |
| `packages/contracts/src/qr-crypto.spec.ts` | Nuevo | 11 pruebas unitarias de contratos puros (entropía, ausencia de PII, AES-256-GCM, tags, nonces únicos, rechazo de claves inválidas y sanitización). |
| `packages/contracts/src/index.ts` | Modificado | Exportación canónica de `qr-crypto.ts`. |
| `apps/api/src/qr/qr-crypto.service.ts` | Nuevo | Servicio NestJS inyectable para tokenización, cifrado/descifrado AES-256-GCM, verificación timing-safe y sanitización de canarios. |
| `apps/api/src/qr/qr-crypto.service.spec.ts` | Nuevo | 6 pruebas unitarias de servicio para generación de tokens, GCM, clave inválida, ausencia de clave (503) y canarios en logs. |
| `apps/api/src/qr/qr.module.ts` | Modificado | Registro de `QrCryptoService` en providers y exports del módulo. |
| `apps/api/src/qr/index.ts` | Modificado | Exportación de `QrCryptoService`. |

---

## 3. Criterios de Aceptación y Verificación

| Criterio | Estado | Evidencia |
|---|---|---|
| **S4 / RF-QR-04** (Decodificación no revela ID ni salud) | ✅ VERIFICADO | Test `assertTokenContainsNoPiiOrHealthData` y pruebas con cadenas canario de salud/correo. |
| **S4 / RNF-SEC-08** (Token opaco impredecible de 32 bytes) | ✅ VERIFICADO | Tests `genera tokens de 32 bytes de entropía con codificación segura para URL`. |
| **S4 / DOC-22 §111** (AES-256-GCM con nonce y auth tag) | ✅ VERIFICADO | Tests de cifrado y descifrado con validación de auth tag de 16 bytes y nonces de 12 bytes. |
| **S4** (Clave inválida o alterada rechazada) | ✅ VERIFICADO | Tests `rechaza el descifrado si se utiliza una clave distinta` y ante tag o ciphertext manipulados. |
| **S4 / RNF-SEC-01** (Canarios token/ciphertext no logueados) | ✅ VERIFICADO | Test `enmascara canarios token y ciphertext impidiendo su filtración a logs` (`[REDACTED_SECRET]`). |
| **DOC-22 §69** (Ausencia de clave: 503 seguro) | ✅ VERIFICADO | Test `arroja 503 ServiceUnavailableException si la clave no está disponible`. |

---

## 4. Métricas de Pruebas

Conforme a la preferencia de workspace #451:

| Métrica | Valor |
|---|---|
| **Pruebas previas (CM-FIC-001 + CM-QRP-001 + CM-QRP-002)** | 71 |
| **Pruebas nuevas de esta tarea (CM-QRP-003)** | 17 (11 en contracts + 6 en service) |
| **Total acumulado del bloque F5** | 88 |
| **Resultado de ejecución** | ✅ **88/88 PASARON (0 fallas)** |

---

## 5. Risk Assessment

`Risk: item 2 (security: primitivas criptográficas simétricas AES-256-GCM, nonces aleatorios de 12 bytes, auth tags de 16 bytes, hashes SHA-256 de lookup y sanitización de canarios en logs)`
