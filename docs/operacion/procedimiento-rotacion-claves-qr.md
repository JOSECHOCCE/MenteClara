# Procedimiento Operacional: Rotación de Claves Criptográficas de Pases QR

| Campo | Valor |
|---|---|
| **Código** | PROC-OPS-004-KEY |
| **Versión** | 1.0.0 |
| **Fecha** | 2026-11-04 |
| **Autor** | Jose Yaranga |
| **Estado** | Aprobada |
| **Tarea Asociada** | CM-OPS-004 (Bloque F10) |
| **Requisitos Trazables** | RNF-SEC-08, RNF-SEC-09, RNF-DISP-01, Spec S4, Ley N° 29733 |

---

## 1. Propósito y Alcance

Este documento describe el procedimiento técnico estándar para la rotación programada o de contingencia de las claves criptográficas simétricas (AES-256-GCM) utilizadas para proteger los pases QR en reposo dentro de CampusMente v2.

### Invariantes de Seguridad y Disponibilidad (Spec S4):
1. **La imagen QR (PNG) sigue disponible** ininterrumpidamente para el estudiante y el profesional antes, durante y después de la rotación.
2. **El token opaco NO cambia**: La cadena aleatoria de 32 bytes y su hash SHA-256 se preservan intactos para no invalidar códigos QR impresos o descargados.
3. **El TTL (tiempo de vida) es fijo**: La fecha de expiración (`expiresAt`) del pase no se reinicia ni se acorta.
4. **Ausencia de clave falla seguro**: Si un pase referencia una clave que ha sido retirada del keyring, el sistema deniega el acceso con `503 Service Unavailable` (`QR_CRYPTO_KEY_UNAVAILABLE`), impidiendo cualquier fuga de información o crash no controlado (DOC-22 §69).
5. **Cero exposición de secretos**: En ningún momento se registran claves, tokens opacos o hashes en logs o trazabilidad.

---

## 2. Arquitectura del Keyring Backend

El servicio [`QrCryptoService`](../../apps/api/src/qr/qr-crypto.service.ts) implementa un almacén multiclave (*Keyring*):
* **Clave Primaria (`primaryKeyId`)**: Clave activa utilizada para cifrar todos los nuevos pases generados.
* **Mapa de Claves (`keyring`)**: Diccionario en memoria que asocia identificadores de clave (`keyId`) con sus respectivos buffers simétricos de 32 bytes (256 bits).
* **Configuración**: Se suministra mediante variables de entorno protegidas (`QR_KEYRING` o `QR_KEY_ID` / `QR_ENCRYPTION_KEY`), garantizando que ningún secreto resida en el repositorio Git (RNF-SEC-09).

---

## 3. Protocolo de Rotación en Cuatro Fases

```mermaid
flowchart LR
    A["Fase 1: Aprovisionar Nueva Clave en Keyring"] --> B["Fase 2: Re-cifrado en Caliente (Script)"]
    B --> C["Fase 3: Verificación de Imagen y Tokens"]
    C --> D["Fase 4: Retiro de Clave Antigua (Old-Key)"]
```

### Fase 1: Aprovisionamiento de Nueva Clave
1. Generar una clave criptográfica de 256 bits mediante entropía del sistema:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. Registrar la nueva clave en la variable de entorno protegida `QR_KEYRING` con un identificador unívoco (ej. `k-2026-q4`):
   ```json
   {
     "k-2026-q3": "<CLAVE_HEX_ANTERIOR>",
     "k-2026-q4": "<CLAVE_HEX_NUEVA>"
   }
   ```
3. Configurar `QR_KEY_ID="k-2026-q4"` para que los nuevos pases se emitan inmediatamente con la clave actualizada.

### Fase 2: Re-cifrado en Caliente de Pases Vigentes
Ejecutar el script operacional de rotación para migrar los pases activos sin interrumpir el servicio:
```bash
# Prueba preliminar en modo simulación
node scripts/rotate-qr-keys.mjs --from-key-id k-2026-q3 --to-key-id k-2026-q4 --dry-run

# Ejecución real
node scripts/rotate-qr-keys.mjs --from-key-id k-2026-q3 --to-key-id k-2026-q4
```
* **Comportamiento**: El motor busca los pases vigentes asociados a `k-2026-q3`, descifra el token opaco con la clave antigua, lo recifra con `k-2026-q4` (generando nuevo nonce de 12 bytes y nuevo tag de 16 bytes), y actualiza el registro en base de datos.
* Los pases revocados o expirados se omiten de forma segura.

### Fase 3: Verificación de Aceptación
1. Comprobar que los pases activos pueden renderizar su imagen PNG (`GET /qr/passes/:id/image`) sin error.
2. Comprobar que el psicólogo autenticado puede escanear y validar el pase consultado.
3. Verificar que `tokenHash` y `expiresAt` se conservan idénticos a los valores previos a la migración.

### Fase 4: Retiro Seguro de la Clave Antigua (*Old-Key Retiro*)
1. Una vez confirmado que todos los pases vigentes fueron migrados a `k-2026-q4`, se retira `k-2026-q3` del `QR_KEYRING`.
2. Si existiera algún pase no migrado o corrupto que intente usar `k-2026-q3`, el sistema arroja inmediatamente:
   ```json
   {
     "statusCode": 503,
     "error": "Service Unavailable",
     "message": "El servicio de cifrado de pases QR no tiene disponible la clave requerida 'k-2026-q3'"
   }
   ```

