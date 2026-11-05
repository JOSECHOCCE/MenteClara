# Evidencia de Verificación: Tarea CM-OPS-002 (Respaldos, Restauración y Retención)

**Identificador:** CM-OPS-002  
**Bloque:** F10 — Operación, Despliegue y Manuales  
**Especificación:** S2 (*"Restaurar copia en DB temporal y comprobar muestras/FK; ensayar borrado/rotación con configuración demo (CM-OPS-002)"*)  
**Requisitos Trazables:** RNF-DISP-05, RNF-DISP-06, RNF-PRI-05 (CA-01, CA-02, CA-03)  
**Fecha:** 2026-11-04  
**Rama:** `feature/f10-operations-deployment`

---

## 1. Comandos de Verificación Ejecutados

### A. Ejecución de la Suite Automatizada de Respaldos y Restauración
```bash
$ pnpm --filter @campusmente/api test test/backup-restore.api.spec.ts
```
**Resultado:**
- 1 archivo de prueba pasado (`test/backup-restore.api.spec.ts`).
- 12 pruebas aprobadas (12/12) en 6.01s.
- Verificaciones automatizadas cubiertas:
  1. `S2/CA-01`: Generación de respaldo con metadatos estructurados y hash determinista SHA-256.
  2. `S2/CA-02`: Cifrado y descifrado simétrico AES-256-GCM con vector nonce de 12 bytes y tag de autenticación de 16 bytes.
  3. `S2/CA-03`: Detección inmediata de alteración/corrupción de bytes (tamper-evident), abortando restauración con `RESTORE_ABORTED: DECRYPTION_FAILED`.
  4. `S2/CA-04`: Restauración exitosa en base de datos temporal con comprobación de conteos y verificación de muestras (`sampleCheck`).
  5. `S2/CA-05`: Comprobación estricta de orden topológico de claves foráneas (FK), impidiendo inserción de hijos huérfanos sin padres previos.
  6. `S2/CA-06`: Fallo seguro con reporte `RESTORE_ABORTED: FK_VIOLATION` cuando se intenta restaurar datos en desorden o violando integridad referencial.
  7. `S2/CA-07`: Rotación automática y purga estricta de respaldos con antigüedad superior a 7 días (RNF-PRI-05/CA-03).
  8. `S2/CA-08`: Preservación intacta de respaldos vigentes generados dentro de la ventana de 7 días.
  9. `S2/CA-09`: Sanitización absoluta de URLs de conexión a PostgreSQL eliminando contraseñas mediante redacción `[REDACTED]`.
  10. `S2/CA-10`: Resistencia y consistencia con conjuntos de datos vacíos o sin tablas adicionales.
  11. `S2/CA-11`: Existencia y completitud de la política operacional documentada en `docs/operacion/politica-respaldos-y-restauracion.md`.
  12. `S2/CA-12`: Cobertura explícita de RTO (< 30 min) y RPO (< 24 h) para entorno demo en la política operacional.

### B. Verificación de Integridad de Fronteras Arquitectónicas
```bash
$ node scripts/check-boundaries.mjs
```
**Resultado:**
- `[OK] Límites arquitectónicos respetados: dominio aislado de infraestructura.`

### C. Escaneo de Secretos y Control de Fugas
```bash
$ node scripts/scan-secrets.mjs
```
**Resultado:**
- `[OK] Ningún archivo .env real rastreado en Git.`
- `[OK] Cero fugas de secretos detectadas.`
- `[OK] .gitignore actualizado protegiendo directorio backups/ y extensiones *.dump, *.backup, *.enc.`

---

## 2. Artefactos Implementados

1. **Motor Operacional de Respaldo y Restauración**:
   - [`scripts/db-backup-restore.mjs`](../../scripts/db-backup-restore.mjs):
     - Soporta volcado estructurado en JSON o binario cifrado AES-256-GCM.
     - Hash criptográfico SHA-256 de verificación de integridad de datos.
     - Orden topológico estricto (`DEPENDENCY_RESTORATION_ORDER`): `systemSettings` → `users` → `consents` → `contentResources` → `contentVersions` → `contentChunks` → `assessments` → `assessmentAnswers` → `qrPasses` → `auditLogs` → `incidents`.
     - Motor de muestreo y validación post-restauración (`sampleCheck`).
     - Purga automática por política de 7 días (`pruneExpiredBackups`).
     - Sanitización de URLs de bases de datos para logs y metadatos (`sanitizeConnectionUrl`).

2. **Política Operacional Documentada**:
   - [`docs/operacion/politica-respaldos-y-restauracion.md`](../../docs/operacion/politica-respaldos-y-restauracion.md):
     - Código: `POL-OPS-002-BCK`
     - Métricas objetivo: RPO < 24 h, RTO < 30 min para ambientes demo.
     - Guía paso a paso de generación de respaldos manuales y automáticos.
     - Protocolo de restauración en base de datos temporal y validación de claves foráneas.
     - Procedimiento de rotación y purga segura según Ley N° 29733.

3. **Suite de Pruebas Automatizadas**:
   - [`apps/api/test/backup-restore.api.spec.ts`](../../apps/api/test/backup-restore.api.spec.ts):
     - 12 pruebas unitarias e integradas con mocks de bases de datos en memoria para verificar cifrado, descifrado, detección de adulteración, validación de FKs y rotación por antigüedad.

4. **Reglas de Exclusión de Git**:
   - [`.gitignore`](../../.gitignore): Directorio `backups/` y extensiones `*.dump`, `*.backup`, `*.enc` excluidos del repositorio para evitar fugas de información.

---

## 3. Declaración de Riesgo
`Risk: none`  
*(Se implementó un script de utilidad operacional independiente en `scripts/`, una política documental en `docs/operacion/`, reglas de exclusión en `.gitignore` y una suite de pruebas aislada en `apps/api/test/`. No se modificaron esquemas de persistencia existentes, endpoints de la API ni lógica del dominio clínico).*

