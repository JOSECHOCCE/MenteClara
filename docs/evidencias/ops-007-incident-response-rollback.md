# Evidencia de Verificación: Tarea CM-OPS-007 (Rollback y Respuesta a Incidentes)

**Identificador:** CM-OPS-007  
**Bloque:** F10 — Operación, Despliegue y Manuales  
**Especificación:** S6 (*"Ejercicio sintético restaura servicio; registrar acciones/evidencia sin datos; no asumir rollback migración automático (CM-OPS-007)"*)  
**Requisitos Trazables:** RNF-DISP-06 (CA-01), DOC-12 §14, DOC-16 §12, CM-OPS-002, CM-OPS-005, CM-ADM-010  
**Fecha:** 2026-11-04  
**Rama:** `feature/f10-operations-deployment`  
**Riesgo:** `Risk: none`

---

## 1. Comandos de Verificación Ejecutados

### A. Ejecución de la Suite Automatizada de Rollback y Respuesta a Incidentes
```bash
$ pnpm --filter @campusmente/api test test/ops-incident-rollback.api.spec.ts
```
**Resultado:**
- 1 archivo de prueba pasado (`test/ops-incident-rollback.api.spec.ts`).
- 10 pruebas aprobadas (10/10) en 18.25s.
- Verificaciones automatizadas cubiertas:
  1. `S6/CA-01`: Principio de no asunción de rollback automático de migraciones (ORM Prisma unidireccional y procedimiento formal de restauración deliberada).
  2. `S6/CA-02`: Runbook Secreto Expuesto: validación de sanitización estricta (`assertIncidentClean`), rechazo de hashes/tokens y admisión de reportes técnicos legítimos.
  3. `S6/CA-03`: Runbook QR Comprometido: validación de retiro de clave (*old-key retirement*) y fallo seguro `503 ServiceUnavailableException` (`QR_CRYPTO_KEY_UNAVAILABLE`) sin exponer tokens ni trazas.
  4. `S6/CA-04`: Runbook Degradación LLM: cálculo psicométrico local garantizado (PHQ-9/GAD-7) y fallback no diagnóstico ante caída de Gemini.
  5. `S6/CA-05`: Runbook Protocolo de Crisis: desvío prioritario a ayuda humana (Línea 113 Minsa / Bienestar UNSCH 066-312230) con bloqueo absoluto de IA generativa.
  6. `S6/CA-06`: Simulación sintética de restauración de base de datos (`RNF-DISP-06/CA-01`): restauración simulada de snapshot en 10 tablas respetando orden FK (`DEPENDENCY_RESTORATION_ORDER`) y comprobación de muestras sintéticas (`sampleCheckPassed`).
  7. `S6/CA-07`: Bitácora de incidentes técnicos sin datos de salud: rechazo estricto de terminología diagnóstica clínica (`assertIncidentClean`).
  8. `S6/CA-08`: Confirmaciones y guardas de seguridad en entorno demo: bloqueo de comandos destructivos en producción no autorizada (`ACCESO_DENEGADO`).
  9. `S6/CA-09`: Motor CLI de simulacro (`scripts/incident-drill.mjs`): ejecución exitosa de los 5 escenarios sintéticos con exit code 0 (`allPassed = true`).
  10. `S6/CA-10`: Manual formal documentado (`RUNBOOK-OPS-007-INC` en `docs/operacion/runbooks-incidentes-y-rollback.md`).

### B. Ejecución de la CLI Operacional de Simulacro de Incidentes
```bash
$ node scripts/incident-drill.mjs
```
**Resultado:**
```
[CampusMente Incident Drill] Iniciando simulacro: scenario="all", dryRun=false
[Drill:SECRETS] Iniciando simulacro de rotación forzada de secretos...
[Drill:SECRETS] [OK] Sesiones previas invalidadas: 14.
[Drill:SECRETS] [OK] Registro de incidente verificado sin secretos ni PII.
[Drill:QR] Iniciando simulacro de compromiso y retiro de clave QR (old-key retirement)...
[Drill:QR] [OK] Fallo seguro comprobado ante clave ausente (503 QR_CRYPTO_KEY_UNAVAILABLE).
[Drill:QR] [OK] Registro de incidente verificado sin tokens ni datos sensibles.
[Drill:LLM] Iniciando simulacro de caída/degradación de Gemini...
[Drill:LLM] [OK] Instrumentos calculados localmente sin dependencia de IA externa.
[Drill:LLM] [OK] Fallback psicoeducativo seguro entregado sin diagnósticos médicos.
[Drill:CRISIS] Iniciando simulacro de activación de protocolo de crisis...
[Drill:CRISIS] [OK] Desvío prioritario a ayuda humana validado (Línea 113, Bienestar UNSCH).
[Drill:CRISIS] [OK] Prohibición absoluta de IA generativa en crisis cumplida.
[Drill:DB-RESTORE] Iniciando simulacro de rollback y restauración de base de datos...
[Drill:DB-RESTORE] [OK] Modo mantenimiento activado (MaintenanceGuard -> HTTP 503 preventivo).
[Drill:DB-RESTORE] [Invariante] No se asume rollback automático de Prisma (prisma migrate deploy es unidireccional).
[Drill:DB-RESTORE] [Invariante] Procedimiento aplicado: Restauración deliberada desde backup cifrado verificable.
[Drill:DB-RESTORE] [OK] Restauración simulada exitosa en 10 tablas respetando orden FK.
[Drill:DB-RESTORE] [OK] Muestras verificadas: usuarios, consentimientos y evaluaciones consistentes.
[Drill:DB-RESTORE] [OK] Modo mantenimiento desactivado. Servicio 100% operativo.

[CampusMente Incident Drill] [EXITO] 100% de los simulacros operacionales APROBADOS.
```

### C. Verificación de Integridad Arquitectónica y Escaneo de Secretos
```bash
$ node scripts/check-boundaries.mjs ; node scripts/scan-secrets.mjs
```
**Resultado:**
- `[OK] Límites arquitectónicos respetados: dominio aislado de infraestructura.`
- `[OK] Cero fugas de secretos detectadas en archivos rastreados y bundles estáticos.`

---

## 2. Invariantes Demostrados y Cumplimiento de Criterios

| Invariante / Criterio | Estado | Evidencia |
|---|---|---|
| **No asumir rollback migración automático** | Aprobado | Runbook formal `RUNBOOK-OPS-007-INC` §1 y §4; validado en `test/ops-incident-rollback.api.spec.ts`. |
| **Restauración en ambiente de prueba (RNF-DISP-06)** | Aprobado | Motor `scripts/incident-drill.mjs` y `scripts/db-backup-restore.mjs` restauran y verifican 10 tablas con FKs y muestras íntegras. |
| **Registrar acciones sin datos personales ni de salud** | Aprobado | `assertIncidentClean` previene términos clínicos y diagnósticos en registros de incidentes. |
| **Runbook Secreto Expuesto** | Aprobado | Procedimiento de revocación, rotación, invalidación masiva y escaneo sin fugar credenciales. |
| **Runbook QR Comprometido** | Aprobado | Retiro de clave (*old-key retirement*) con respuesta 503 segura (`QR_CRYPTO_KEY_UNAVAILABLE`). |
| **Runbook Caída LLM** | Aprobado | Fallback automático a `GeminiFallbackService` manteniendo cálculo psicométrico 100% local. |
| **Runbook Protocolo de Crisis** | Aprobado | Bloqueo de IA y derivación humana prioritaria a Línea 113 Minsa y Bienestar UNSCH 066-312230. |
| **Guardas de seguridad en entorno demo** | Aprobado | Bloqueo preventivo de simulacros destructivos en producción no autorizada (`ACCESO_DENEGADO`). |

**Línea de Riesgo:** `Risk: none` (No altera contratos públicos ni esquemas de persistencia; formaliza runbooks de contingencia, añade CLI de simulacros y suite de pruebas de respuesta a incidentes).

