# Evidencia de Verificación: Tarea CM-QAL-008 (Resiliencia y Mantenimiento)

**Identificador:** CM-QAL-008  
**Bloque:** F9 — Verificación Integrada de Calidad  
**Especificación:** S8 (*"Flujos centrales continúan en caída parcial; DB ausente estado claro sin inventar contacto; mantenimiento no se confunde con cierre clínico"*)  
**Requisitos Trazables:** RNF-DISP-01, RNF-DISP-02, RNF-DISP-03, RNF-DISP-04, RNF-DISP-07, RNF-RES-03, RNF-RES-04, RNF-RES-05, RNF-RES-06, RNF-RES-07, HU-QA-06.  
**Fecha:** 2026-11-04  
**Rama:** `feature/f9-quality-verification`

---

## 1. Comandos de Verificación Ejecutados

### A. Pruebas de Dominio y Contratos de Mantenimiento (`@campusmente/contracts`)
```bash
$ pnpm --filter @campusmente/contracts test
```
**Resultado:**
- 16 archivos de prueba pasados (16/16).
- 525 pruebas aprobadas (525/525).
- Verificados: `ApiErrorCode.MAINTENANCE_MODE`, mapeo a HTTP 503, constante inmutable `CANONICAL_MAINTENANCE_CLINICAL_NOTICE` y constructor de payload `createMaintenanceStatusPayload`.

### B. Pruebas de Interfaz de Usuario Accesible (`@campusmente/ui`)
```bash
$ pnpm --filter @campusmente/ui test
```
**Resultado:**
- 1 archivo de prueba pasado.
- 46 pruebas aprobadas (46/46).
- Verificado componente `MaintenanceNotice` con `role="status"`, distinción clínica explícita de no-cierre y enlaces telefónicos directos a canales de emergencia (Línea 113 opción 5 MINSA, SAMU 106).

### C. Pruebas de Integración y Guardia de Mantenimiento (`@campusmente/api`)
```bash
$ pnpm --filter @campusmente/api test src/common/security/guards/maintenance.guard.spec.ts test/resilience-maintenance.api.spec.ts
```
**Resultado:**
- 2 archivos de prueba pasados (2/2).
- 21 pruebas aprobadas (21/21).
- Cobertura completa de la especificación S8:
  1. Autonomía de flujos centrales ante caída de Gemini (crisis, scoring PHQ-9/GAD-7, criptografía QR AES-256-GCM, biblioteca, simulador).
  2. Degradación por capas del copiloto ante timeout/error a modo `FALLBACK` con alternativas manuales y cero exposición de stack/secretos.
  3. Estado honesto y desacoplado de salud ante base de datos inalcanzable (`/health/live` 200 vs `/health/ready` 503 `disconnected`).
  4. Protocolo estático incondicional de crisis (`STATIC_HARD_FALLBACK_CRISIS_GUIDANCE`) con canales verídicos del Estado Peruano (cero números inventados).
  5. Filtro global redacta credenciales postgres y consultas SQL.
  6. Intercepción 503 en modo mantenimiento con código `MAINTENANCE_MODE`.
  7. Aclaración obligatoria garantizando que el mantenimiento técnico no se confunde con alta o cierre clínico.
  8. Preservación estática de líneas de auxilio 24/7 (Línea 113) en mantenimiento.
  9. Bypass para sondas de salud y configuración administrativa.
  10. Inmutabilidad de datos y registros clínicos en la base de datos.

### D. Comprobación de Límites Arquitectónicos
```bash
$ node scripts/check-boundaries.mjs
```
**Resultado:**
```text
[Architecture Lint] Verificando límites arquitectónicos de capas...
[OK] Límites arquitectónicos respetados: dominio aislado de infraestructura.
```

---

## 2. Artefactos Modificados y Creados

1. **`packages/contracts/src/maintenance.ts`**: Contrato canónico de mantenimiento, leyenda clínica obligatoria de no-cierre y constructor de payload.
2. **`packages/contracts/src/index.ts`**: Registro de `ApiErrorCode.MAINTENANCE_MODE` y exportaciones del dominio de mantenimiento.
3. **`packages/ui/src/index.tsx`**: Componente accesible `MaintenanceNotice` con WCAG AA, distinción clínica y líneas de auxilio.
4. **`apps/api/src/common/security/decorators/maintenance-exempt.decorator.ts`**: Decorador `@MaintenanceExempt()`.
5. **`apps/api/src/common/security/guards/maintenance.guard.ts`**: Guardia global para intercepción 503 de mantenimiento.
6. **`apps/api/src/common/security/guards/maintenance.guard.spec.ts`**: Suite unitaria de la guardia (6 pruebas).
7. **`apps/api/src/common/filters/global-exception.filter.ts`**: Enriquecimiento de payloads de error con `clinicalNotice` y `emergencyContacts`.
8. **`apps/api/src/health/health.controller.ts`**: Decorado con `@MaintenanceExempt()`.
9. **`apps/api/src/app.module.ts`**: Registro de `MaintenanceGuard` como guardia global.
10. **`apps/api/test/resilience-maintenance.api.spec.ts`**: Suite integral de verificación de resiliencia y mantenimiento (15 pruebas).
11. **`docs/resiliencia/reporte-resiliencia-y-mantenimiento.md`**: Reporte técnico formal.

---

## 3. Declaración de Riesgo
`Risk: none`  
*(Se incorporaron contratos puros, componentes de UI para avisos de mantenimiento, la guardia de seguridad con bypass de salud y suites de pruebas exhaustivas. No se alteraron esquemas de persistencia ni contratos preexistentes).*

