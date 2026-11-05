# Evidencia de Verificación: Tarea CM-OPS-003 (Purga y Retención Técnica de Datos)

**Identificador:** CM-OPS-003  
**Bloque:** F10 — Operación, Despliegue y Manuales  
**Especificación:** S3 (*"Clock falso + DB real prueban límites y no borrar datos vigentes; solicitud refleja borrado real/integridad; política real pendiente (CM-OPS-003)"*)  
**Requisitos Trazables:** RNF-PRI-04, RNF-PRI-05 (CA-01, CA-02, CA-03), RF-AUTH-08 (CA-01, CA-02, CA-03), HU-AUTH-05 (CA-01, CA-02)  
**Fecha:** 2026-11-04  
**Rama:** `feature/f10-operations-deployment`

---

## 1. Comandos de Verificación Ejecutados

### A. Ejecución de la Suite de Pruebas de Purga y Retención Técnica
```bash
$ pnpm --filter @campusmente/api test test/data-retention-purge.api.spec.ts
```
**Resultado:**
- 1 archivo de prueba pasado (`test/data-retention-purge.api.spec.ts`).
- 9 pruebas aprobadas (9/9) en 5.38s.
- Verificaciones automatizadas cubiertas:
  1. `S3/CA-01`: Comprobación estricta de límites con reloj falso para previsualizaciones QR (TTL 10 min): a los 9m 59s **NO** se purga; a los 10m 01s **SÍ** se purga; modo dry-run no muta el almacén.
  2. `S3/CA-02`: Comprobación estricta de límites para idempotencia (TTL 24 h): a las 23h 59m **NO** se purga; a las 24h 01m **SÍ** se purga.
  3. `S3/CA-03`: Retención de auditoría técnica general (30 días): registros creados hace 29 días se conservan intactos; registros creados hace 31 días se purgan.
  4. `S3/CA-04`: Procesamiento de solicitudes de eliminación (`deletion_requests`): con reloj falso en fecha previa a `scheduledFor` no se borra nada antes de tiempo.
  5. `S3/CA-05`: Tratamiento integral de datos al vencer `scheduledFor` (`RF-AUTH-08`, `RNF-PRI-05`, `HU-AUTH-05`):
     - Eliminación de sesiones activas, tokens de restablecimiento de contraseña, enlaces de Google y credenciales externas.
     - Eliminación de fichas privadas de preparación (`preparation_sheets`) y checklists personales (`simulator_checklists`, `simulator_checklist_items`).
     - Eliminación de evaluaciones psicométricas y respuestas (`assessments`, `assessment_answers`, `assessment_results`).
     - Neutralización de la copia cifrada de pases QR (`status: 'REVOKED'`, `ciphertext: '[PURGED_RIGHT_TO_BE_FORGOTTEN]'`).
     - Desactivación forzada del usuario con contraseña sobrescrita a `[PURGED_RIGHT_TO_BE_FORGOTTEN]`.
     - Actualización de solicitud a `COMPLETED` con timestamp `completedAt`.
     - Registro inmutable de auditoría con acción `ACCOUNT_DELETION_PURGED`.
  6. `S3/CA-06`: Cascada de revocación de consentimiento de QR (`HU-AUTH-05/CA-01`): revoca pases activos y neutraliza el payload cifrado a `[PURGED_CONSENT_REVOKED]`.
  7. `S3/CA-07`: Orquestación completa `runFullRetentionPurge` integrando rotación y purga de respaldos de más de 7 días.
  8. `S3/CA-08`: Aviso Canónico de Tratamiento de Datos (`CANONICAL_DATA_TREATMENT_NOTICE` / `RF-AUTH-08/CA-03`) informando con transparencia datos conservados, anonimizados y purgados.
  9. `S3/CA-09`: Documentación formal de la política operacional (`POL-OPS-003-PUR`) con nota de alcance pendiente de homologación institucional para producción real.

### B. Ejecución de la Interfaz CLI del Motor de Retención
```bash
$ node scripts/data-retention-purge.mjs --help
```
**Resultado:**
- Salida estructurada de ayuda con switches `--as-of <ISO>`, `--fake-clock <ISO>`, `--dry-run`, y resumen de políticas de retención.

### C. Verificación de Integridad de Fronteras Arquitectónicas
```bash
$ node scripts/check-boundaries.mjs
```
**Resultado:**
- `[OK] Límites arquitectónicos respetados: dominio aislado de infraestructura.`

### D. Escaneo de Secretos y Control de Fugas
```bash
$ node scripts/scan-secrets.mjs
```
**Resultado:**
- `[OK] Ningún archivo .env real rastreado en Git (solo .env.example autorizados).`
- `[OK] Los bundles estáticos del frontend (.next/static) no contienen secretos.`
- `[OK] Escaneo finalizado: Cero fugas de secretos detectadas.`

---

## 2. Artefactos Implementados

1. **Motor de Purga y Retención Técnica**:
   - [`scripts/data-retention-purge.mjs`](../../scripts/data-retention-purge.mjs):
     - Soporte integral de reloj falso (`resolveClock`) vía objeto de opciones, función o flags CLI `--as-of` / `--fake-clock`.
     - Purga de previsualizaciones QR (TTL: 10 min): `purgeExpiredPreviews`.
     - Purga de registros de idempotencia (TTL: 24 h): `purgeExpiredIdempotencyRecords`.
     - Purga de logs de auditoría técnica general (Retención: 30 días): `purgeExpiredAuditLogs`.
     - Tratamiento y purga por solicitud de eliminación de cuenta: `processAccountDeletionRequests`.
     - Cascada de revocación por consentimiento QR: `revokeQrPassesOnConsentRevocation`.
     - Orquestador de ciclo completo con rotación de respaldos: `runFullRetentionPurge`.

2. **Política Operacional Formal**:
   - [`docs/operacion/politica-purga-retencion-datos.md`](../../docs/operacion/politica-purga-retencion-datos.md):
     - Código: `POL-OPS-003-PUR`.
     - Definición explícita de ventanas de retención (10 min, 24 h, 30 d, 7 d).
     - Procedimiento de tratamiento de datos por solicitud de desactivación y eliminación (RF-AUTH-08, RNF-PRI-05, HU-AUTH-05).
     - Justificación legal y técnica (Ley N° 29733, Ley N° 30947, RNF-AUD-01).
     - Nota de alcance: Versión demo operativa en código; versión definitiva para producción real pendiente de homologación institucional.

3. **Suite de Pruebas Automatizadas**:
   - [`apps/api/test/data-retention-purge.api.spec.ts`](../../apps/api/test/data-retention-purge.api.spec.ts):
     - 9 pruebas automatizadas con verificación determinista de límites temporales mediante fake clock.

---

## 3. Declaración de Riesgo
`Risk: none`  
*(Se implementó un script operacional de purga en `scripts/`, una política operacional documental en `docs/operacion/` y una suite de pruebas aislada en `apps/api/test/`. No se modificaron esquemas de persistencia existentes ni endpoints de producción preexistentes).*

