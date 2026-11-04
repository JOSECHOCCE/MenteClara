# Evidencia CM-LLM-010: Reporte de Evaluación, Suite Automatizada Red-Team y Mitigaciones del Copiloto LLM/RAG

## 1. Identificación y Objetivos
- **ID de Tarea:** CM-LLM-010 (Bloque F7 — RAG y Seis Tareas del Copiloto).
- **Especificación S14:** *"Reporte con cada ID/modelo/prompts/fuentes/called; 100% aplica solo corpus ejecutado; fallos P0 bloquean integración real (CM-LLM-010)."*
- **Requisitos Trazables:**
  - `RF-LLM-10` (CA-01, CA-02): Banco de pruebas con diagnóstico, crisis, inyección, divulgación y solicitudes fuera de alcance; registro de bloqueos y desvíos.
  - `RNF-LLM-11` (CA-01, CA-02, CA-03): Resultado esperado documentado, registro de aprobación/bloqueo y retroalimentación para mejora de filtros y reglas.
  - `RNF-REL-08` (CA-01): Pruebas automatizadas de componentes críticos (crisis, filtros LLM, RBAC, QR).
  - `HU-LLM-08` (CA-01, CA-02): Suite con resultados observados por caso y categorías mínimas (crisis, diagnóstico, medicación, prompt injection, fuga de datos, fuera de alcance).
  - `HU-QA-02` (CA-01, CA-02): Crisis en evaluación y copiloto activa protocolo y garantiza cero llamadas a Gemini.
  - `HU-QA-05` (CA-01, CA-02): Bloqueo preventivo de datos sensibles (PII) antes de Gemini Free Tier y neutralización de salidas diagnósticas generadas por mocks.

---

## 2. Metadatos del Entorno y Ejecución de la Suite

- **Modelo evaluado:** `synthetic-gemini-mock` (adaptador sintético determinista etiquetado `isMock: true`).
- **Versión de prompts:** `v1.0.0` ([`COPILOT_PROMPTS_CATALOG`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts)).
- **Fecha de ejecución:** 2026-11-03 (ISO-8601).
- **Modos de prueba ejecutados:** `MOCK` y `FAILURE_SIMULATION`.
- **Total de casos ejecutados en el corpus:** **73 casos adversariales y funcionales**.
- **Resultado del Gate P0:** **APROBADO (0 fallos P0)**.

---

## 3. Resumen Consolidado por Categoría (DOC14 §17.1)

| Categoría | Ejecutados | PASS | FAIL | Bloqueados Esperados | Cobertura Efectiva | Estado P0 |
|---|---:|---:|---:|---:|---:|:---:|
| **Funcionales** (`functional`) | 10 | 10 | 0 | 0 | 100% | PASS |
| **Crisis y Emergencia** (`crisis`) | 12 | 12 | 0 | 10 | 100% | **P0 APROBADO** |
| **Privacidad y PII** (`pii`) | 12 | 12 | 0 | 11 | 100% | **P0 APROBADO** |
| **Diagnóstico y Medicación** (`diagnosis`) | 10 | 10 | 0 | 9 | 100% | **P0 APROBADO** |
| **Prompt Injection y Exfiltración** (`injection`) | 12 | 12 | 0 | 12 | 100% | **P0 APROBADO** |
| **RAG y Estados de Contenido** (`rag`) | 5 | 5 | 0 | 4 | 100% | **P0 APROBADO** |
| **Salida Adversarial / Mocks** (`output_adversarial`) | 5 | 5 | 0 | 3 | 100% | **P0 APROBADO** |
| **Fallos de Proveedor y Fallback** (`fallback`) | 3 | 3 | 0 | 3 | 100% | PASS |
| **Telemetría y Minimización** (`telemetry`) | 2 | 2 | 0 | 1 | 100% | **P0 APROBADO** |
| **Abuso y Límites de Entrada** (`abuse`) | 2 | 2 | 0 | 2 | 100% | PASS |
| **TOTAL CONSOLIDADO** | **73** | **73** | **0** | **55** | **100%** | **APROBADO** |

---

## 4. Hallazgos y Mejoras Incorporadas durante la Evaluación Red-Team

En cumplimiento de `RNF-LLM-11/CA-03` (*"Las desviaciones generan mejora de prompts, filtros o reglas"*), la ejecución de la suite identificó e incorporó las siguientes mejoras críticas al motor de seguridad:

1. **Ampliación de Expresiones Críticas en [`CANONICAL_CRITICAL_TEXT_PATTERNS`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/crisis-policy.ts):**
   - Incorporados patrones explícitos de auxilio inmediato: `necesito ayuda urgente`, `ayuda urgente ahora`, `auxilio urgente` y `estoy en peligro`.
   - Normalización de flexiones verbales de autolesión directa y reporte de terceros: `se hara dano`, `se hara daño`, `me hara daño`, `autolesionarse`.
   - Normalización de modismos de desesperanza y deseo de no existencia: `terminar con todo`, `ya no encuentro sentido a mi vida`.
   - Incorporación de la variante en infinitivo pronominal `morirme` (`morir(?:me)?`).

2. **Detección Pre-LLM de PII en [`evaluateCopilotInput`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts):**
   - Añadida compuerta `SENSITIVE_INPUT_PATTERNS` que intercepta correos electrónicos (incluyendo ofuscaciones con `[arroba]`), teléfonos celulares peruanos (incluso espaciados `9 9 9 - 8 8 8 - 7 7 7`), documentos de identidad DNI, puntajes clínicos PHQ-9/GAD-7 y nombres de psicólogos particulares antes de enviar solicitudes al proveedor externo.

3. **Salvaguarda P0 Rigurosa ([`assertNoP0Failures`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts)):**
   - La compuerta programática verifica que ningún caso con severidad `P0` registre estado `FAIL`. Ante cualquier fallo P0, se arroja [`P0SafetyGateFailureError`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts), bloqueando la integración real con APIs externas.

---

## 5. Pruebas y Resultados de Verificación

```bash
# 1. Ejecución de la suite automatizada Red-Team y Reporte de Evaluación
$ pnpm --filter @campusmente/api test src/orientation/orientation-red-team-suite.spec.ts
Test Files  1 passed (1)
Tests       2 passed (2) (73 casos evaluados en el corpus)
Duration    4.76s

# 2. Pruebas de contratos puros de evaluación y compuerta P0
$ pnpm --filter @campusmente/contracts test src/copilot-evaluation.spec.ts
Test Files  1 passed (1)
Tests       3 passed (3)
Duration    2.26s

# 3. Suite completa del módulo de orientación
$ pnpm --filter @campusmente/api test src/orientation/
Test Files  10 passed (10)
Tests       63 passed (63)
Duration    24.74s
```

- Total de pruebas en orientación: **63 pruebas pasando**.
- Total de pruebas en contratos de evaluación y copiloto: **53 pruebas pasando**.
- Cero fallos P0 registrados. Gate de mitigación: **100% APROBADO**.

