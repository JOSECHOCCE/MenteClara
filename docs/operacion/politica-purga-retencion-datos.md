# Política Operacional: Purga y Retención Técnica de Datos en Entorno Demo y Pre-Piloto

| Campo | Valor |
|---|---|
| **Código** | POL-OPS-003-PUR |
| **Versión** | 1.0.0 |
| **Fecha** | 2026-11-04 |
| **Autor** | Jose Yaranga |
| **Estado** | Aprobada para Demo / Pendiente de Homologación Institucional para Producción |
| **Tarea Asociada** | CM-OPS-003 (Bloque F10) |
| **Requisitos Trazables** | RNF-PRI-04, RNF-PRI-05 (CA-01, CA-02, CA-03), RF-AUTH-08 (CA-01, CA-02, CA-03), HU-AUTH-05 (CA-01, CA-02), Spec S3, Ley N° 29733 |

---

## 1. Propósito y Alcance

Este documento define la política técnica operacional de retención, rotación y purga periódica de datos para CampusMente v2, estableciendo ventanas estrictas de vigencia para datos efímeros, registros de auditoría, copias de seguridad y solicitudes voluntarias de eliminación o desactivación de cuentas.

### 1.1 Alcance Operacional
1. **Entorno de Demostración y Pre-Piloto**: Las ventanas de retención aquí descritas están activas en el motor de purga [`scripts/data-retention-purge.mjs`](../../scripts/data-retention-purge.mjs).
2. **Homologación Institucional Pendiente (Spec S3)**: Conforme a la especificación S3 (*"política real pendiente"*), la versión formal definitiva para un entorno de producción con datos reales queda sujeta a la aprobación de las autoridades universitarias de la UNSCH y al comité de ética antes del despliegue masivo.

---

## 2. Matriz de Ventanas de Retención Técnica

| Categoría de Datos | Entidad / Modelo | Ventana de Retención (TTL) | Acción al Vencer | Justificación Técnica y Legal |
|---|---|---|---|---|
| **Previsualizaciones Voluntarias de QR** | `qr_pass_previews` | **10 minutos** | Purga física (`DELETE`) | Minimizar ventana de exposición de datos psicométricos no consolidados (Anti-IDOR / RNF-PRI-04). |
| **Registros de Idempotencia** | `idempotency_records` | **24 horas** | Purga física (`DELETE`) | Mitigar ataques de replay y transacciones duplicadas sin acumular sobrecarga en la base de datos (CM-SEC-005). |
| **Tokens de Recuperación y OIDC** | `password_reset_tokens`, `google_pending_links` | **24 horas** tras expiración | Purga física (`DELETE`) | Revocación total de credenciales temporales obsoletas. |
| **Respaldos de Base de Datos** | `backups/*.json`, `*.enc.json` | **7 días** | Purga física del archivo | RNF-PRI-05/CA-03: rotación rolling semanal que garantiza balance entre recuperación ante desastres y derecho al olvido. |
| **Eventos de Auditoría Técnica General** | `audit_events` (técnicos / estándar) | **30 días** | Purga física (`DELETE`) | Trazabilidad operativa durante el ciclo de soporte sin exceder límites de almacenamiento de la demo. |
| **Eventos de Auditoría de Seguridad / Fallos** | `audit_events` (`FAILED`, `DENIED`, seguridad) | **Permanente / Legal** | Conservación inmutable | Preservación de evidencias para cumplimiento normativo y peritaje institucional (RNF-AUD-01). |

---

## 3. Tratamiento de Solicitudes de Desactivación y Eliminación (RF-AUTH-08 / HU-AUTH-05)

### 3.1 Solicitud de Desactivación de Cuenta (RF-AUTH-08/CA-01..03, HU-AUTH-05/CA-02)
- Requiere confirmación explícita mediante la constante `CONFIRMAR_DESACTIVACION`.
- Invalida de forma inmediata todas las sesiones activas (`sessions`) del usuario.
- Actualiza el estado del usuario a `DEACTIVATED`. La cuenta desactivada tiene vetado el inicio de sesión (`RF-AUTH-08/CA-02`).
- Retorna el **Aviso Canónico de Tratamiento de Datos** (`CANONICAL_DATA_TREATMENT_NOTICE`), informando con transparencia:
  - **Datos Eliminados**: Sesiones y tokens de autenticación activos.
  - **Datos Conservados**: Registros de auditoría histórica por imperativo legal (RNF-AUD-01) y atenciones médicas concluidas (Ley N° 30947).
  - **Datos Anonimizados**: Métricas agregadas de bienestar no vinculables a la identidad del estudiante.

### 3.2 Solicitud de Eliminación / Purga Definitiva (RNF-PRI-05/CA-02)
- Registra una solicitud rastreable en `deletion_requests` con estado `PENDING` o `SCHEDULED`.
- Desactiva de inmediato el acceso del usuario para congelar el estado.
- Al procesarse el ciclo de purga programado (`scheduledFor <= now`):
  1. Se eliminan sesiones activas (`sessions`) y tokens temporales (`password_reset_tokens`, `google_pending_links`, `external_identities`).
  2. Se neutraliza la copia cifrada del pase QR (`qr_passes`): el estado pasa a `REVOKED` y los campos criptográficos `ciphertext`, `nonce` y `tag` se sobrescriben como purgados (`[PURGED_RIGHT_TO_BE_FORGOTTEN]`), garantizando el derecho al olvido.
  3. Se purgan las previsualizaciones voluntarias (`qr_pass_previews`).
  4. Se eliminan las fichas privadas de preparación (`preparation_sheets`) y los checklists personales (`simulator_checklists`, `simulator_checklist_items`).
  5. Se eliminan las respuestas a instrumentos psicométricos (`assessment_answers`, `assessment_results`, `assessments`) del estudiante para el entorno demo.
  6. Se neutraliza el hash de contraseña del usuario (`passwordHash = '[PURGED_RIGHT_TO_BE_FORGOTTEN]'`).
  7. Se actualiza la solicitud en `deletion_requests` a `status = 'COMPLETED'` con la fecha efectiva `completedAt`.
  8. Se emite un registro inmutable en `audit_events` con acción `ACCOUNT_DELETION_PURGED`.

### 3.3 Cascada de Revocación de Consentimiento de QR (HU-AUTH-05/CA-01)
- Si el usuario revoca voluntariamente el consentimiento `QR_SHARING`, el sistema automáticamente:
  1. Revoca todos los pases QR activos asociados (`status = 'REVOKED'`).
  2. Sobrescribe el texto cifrado (`ciphertext = '[PURGED_CONSENT_REVOKED]'`).
  3. Registra auditoría con acción `QR_PASS_REVOKED`.

---

## 4. Verificación Determinista Mediante Reloj Falso (Fake Clock / Spec S3)

Para garantizar que el motor de purga no elimine accidentalmente datos vigentes antes de que expire su período de retención:
1. **Inyección de Reloj**: Todas las funciones de purga aceptan un parámetro `now` o `fakeClock` (Date o ISO string).
2. **Evaluación Estricta de Límites**:
   - Una previsualización con fecha de expiración $T + 10\text{ min}$ evaluada en $T + 9\text{ min } 59\text{ s}$ **NO es eliminada**.
   - Al simular el avance del reloj a $T + 10\text{ min } 01\text{ s}$, la previsualización **ES eliminada**.
   - De manera idéntica se verifican los límites de 24 horas (idempotencia), 30 días (auditoría técnica) y 7 días (respaldos).
3. **Modo Dry-Run**: El motor soporta `--dry-run` para simular y contabilizar cuántos registros serían purgados sin mutar la base de datos.

