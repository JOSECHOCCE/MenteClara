# Evidencia de Verificación: Tarea CM-OPS-008 (Consolidación de Manuales y Demostración Completa)

**Identificador:** CM-OPS-008  
**Bloque:** F10 — Operación, Despliegue y Manuales  
**Especificación:** S7 (*"Demo ensayada sintética, manual coincide app; capturas de resultados ejecutados sin PASS anticipado (CM-OPS-008)"*)  
**Requisitos Trazables:** HU-QA-10 (CA-01, CA-02), DOC-17, DOC-18, DOC-19, CM-QAL-007, CM-OPS-005  
**Fecha:** 2026-11-04  
**Rama:** `feature/f10-operations-deployment`  
**Riesgo:** `Risk: none`

---

## 1. Comandos de Verificación Ejecutados

### A. Ejecución de la Suite Automatizada de Manuales y Demostración
```bash
$ pnpm --filter @campusmente/api test test/ops-manuals-demo.api.spec.ts
```
**Resultado:**
- 1 archivo de prueba pasado (`test/ops-manuals-demo.api.spec.ts`).
- 10 pruebas aprobadas (10/10) en 8.43s.
- Verificaciones automatizadas cubiertas:
  1. `S7/CA-01`: Manual del estudiante (`docs/manuales/manual-estudiante.md` / `MAN-OPS-008-EST`) coincide con rutas reales en Next.js (`/login`, `/consent`, `/dashboard/student`, `/privacidad`).
  2. `S7/CA-02`: Manual profesional y administrativo (`docs/manuales/manual-profesional-y-admin.md` / `MAN-OPS-008-PRO`) coincide con rutas reales (`/dashboard/psychologist`, `/dashboard/admin`, `/admin/usuarios`) y formaliza el principio de aislamiento clínico garantizado (RNF-SEC-01).
  3. `S7/CA-03`: Guion de demostración (`docs/manuales/guion-demostracion-y-plan-b.md` / `GUIA-OPS-008-DEMO`) formaliza las 6 etapas ordenadas y el Plan B de contingencia ante fallos externos.
  4. `S7/CA-04`: Invariante de datos sintéticos: verificación de que las cuentas de demostración emplean exclusivamente dominios ficticios seguros (`.test`, `.example`, `@unsch.edu.pe`) sin datos de personas reales (`HU-QA-10/CA-01`).
  5. `S7/CA-05`: Caso ordinario ensayado: evaluación PHQ-9 genera puntaje orientativo (8/27, sintomatología leve) y pase QR opaco con hash SHA-256.
  6. `S7/CA-06`: Caso crítico ensayado: respuesta positiva en ítem 9 activa protocolo de crisis inmediato con derivación humana (Línea 113 / Bienestar UNSCH 066-312230) y bloqueo absoluto de IA generativa.
  7. `S7/CA-07`: Consulta profesional ensayada: psicólogo autorizado valida pase QR opaco preservando la confidencialidad médica y sin acceso a estudiantes no asignados.
  8. `S7/CA-08`: Plan B ensayado: degradación graciosa ante fallo de red o API de Gemini, entregando orientación local segura desde biblioteca de psicoeducación aprobada.
  9. `S7/CA-09`: Motor CLI `scripts/demo-drill.mjs` ejecuta el ensayo sintético completo de 7 etapas con exit code 0 (`allPassed = true`).
  10. `S7/CA-10`: Ausencia de PASS anticipado: todas las aserciones provienen de ejecuciones reales observadas con aserciones comprobadas.

### B. Ejecución del Ensayo Sintético del Guion de Demostración
```bash
$ node scripts/demo-drill.mjs
```
**Resultado:**
```
[CampusMente Demo Rehearsal] Iniciando ensayo sintético del guion de exposición (CM-OPS-008)...
[CampusMente Demo Rehearsal] [OK] Etapa 1: Cuentas y datos 100% sintéticos validados.
[CampusMente Demo Rehearsal] [OK] Etapa 2: Caso ordinario estudiante (PHQ-9 + QR opaco) ensayado.
[CampusMente Demo Rehearsal] [OK] Etapa 3: Caso crítico ensayado (derivación humana + cero Gemini).
[CampusMente Demo Rehearsal] [OK] Etapa 4: Recorrido presencial de atención institucional ensayado.
[CampusMente Demo Rehearsal] [OK] Etapa 5: Consulta por psicólogo y validación de pase QR ensayada.
[CampusMente Demo Rehearsal] [OK] Etapa 6: Consola administrativa con aislamiento clínico (RNF-SEC-01) ensayada.
[CampusMente Demo Rehearsal] [OK] Etapa 7: Plan B y degradación graciosa local ensayada con éxito.

[CampusMente Demo Rehearsal] [EXITO] 100% de las 7 etapas del guion APROBADAS sin PASS anticipado.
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
| **Manual coincide con la app real** | Aprobado | Rutas `/login`, `/consent`, `/dashboard/student`, `/dashboard/psychologist`, `/dashboard/admin`, `/privacidad` verificadas físicamente en código y en `MAN-OPS-008-EST` / `MAN-OPS-008-PRO`. |
| **Aislamiento clínico garantizado** | Aprobado | El rol `ADMIN` no tiene acceso a respuestas de cuestionarios ni expedientes de salud (`RNF-SEC-01`). |
| **Datos 100% sintéticos (HU-QA-10/CA-01)** | Aprobado | Cuentas demo usan dominios `.test`, `.example`, `@unsch.edu.pe` sintéticos sin PII real. |
| **Guion en 6 etapas + Plan B (HU-QA-10/CA-02)** | Aprobado | Formalizado en `GUIA-OPS-008-DEMO` y ensayado mediante `scripts/demo-drill.mjs`. |
| **Ausencia de PASS anticipado** | Aprobado | 10 aserciones unitarias y de integración ejecutan y observan resultados reales sin mocks estáticos triviales. |

**Línea de Riesgo:** `Risk: none` (No modifica contratos existentes ni esquemas de persistencia; consolida manuales operativos, formaliza el guion de demostración y añade herramientas automatizadas de ensayo).

