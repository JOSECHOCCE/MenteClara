# Evidencia Formal de Verificación — Tarea CM-QAL-007

- **Tarea:** `CM-QAL-007 — Comprobar transparencia y lenguaje del producto`
- **Bloque:** F9 (Plan F9 — Verificación integrada de calidad)
- **Fecha:** 2026-11-04
- **Rama:** `feature/f9-quality-verification`
- **Especificación ODD:** **Spec S7** (*"Checklist editorial con capturas; no diagnóstico ni promesas; usuario distingue local/mock/Gemini real (CM-QAL-007)"*)
- **Fuentes Cubiertas:** `RNF-USE-01`, `RNF-USE-02`, `RNF-USE-08`, `RNF-USE-09`, `RNF-EXP-01`, `RNF-EXP-02`, `RNF-EXP-03`, `RNF-EXP-04`, `RNF-EXP-05`, `RNF-EXP-06`.

---

## 1. Comandos Ejecutados y Resultados de Pruebas

### Comando 1: Suite de Transparencia, Lenguaje Editorial y Procedencia
```powershell
pnpm --filter web test src/app/transparency-editorial.spec.tsx
```

**Salida Observada:**
```text
$ vitest run --passWithNoTests src/app/transparency-editorial.spec.tsx

 RUN  v3.2.7 C:/Users/yaran/Documents/antigravity/CampusMentev2/apps/web

 ✓ src/app/transparency-editorial.spec.tsx (12 tests) 248ms

 Test Files  1 passed (1)
      Tests  12 passed (12)
   Start at  19:11:25
   Duration  7.28s (transform 548ms, setup 785ms, collect 989ms, tests 248ms, environment 3.19s, prepare 1.08s)
```

**Métricas (Preferencia #451):**
- **Total:** 12
- **Aprobadas:** 12 (100%)
- **Fallidas:** 0
- **Duración:** 7.28s (tiempo neto de pruebas: 248ms)

---

### Comando 2: Suite del Paquete de Componentes UI
```powershell
pnpm --filter @campusmente/ui test
```

**Salida Observada:**
```text
$ vitest run

 RUN  v3.2.7 C:/Users/yaran/Documents/antigravity/CampusMentev2/packages/ui

 ✓ src/index.spec.tsx (44 tests) 529ms

 Test Files  1 passed (1)
      Tests  44 passed (44)
   Start at  19:09:57
   Duration  6.09s (transform 548ms, setup 831ms, collect 819ms, tests 529ms, environment 2.85s, prepare 352ms)
```

---

## 2. Matriz de Cobertura de Criterios

| Criterio | Comprobación Real | Veredicto |
|---|---|:---:|
| `RNF-USE-01/CA-01` | Español claro, respetuoso y centrado en la persona; cero culpabilización o dramatización innecesaria | **PASS** |
| `RNF-USE-02/CA-01` | Avisos de límites de interpretación incorporados en todos los resultados y dashboards | **PASS** |
| `RNF-USE-02/CA-02` | Prohibición estricta de etiquetas categóricas ("diagnosticado con", "tienes X", etc.) | **PASS** |
| `RNF-USE-08/CA-01` | Textos de ayuda contextual breves presentes sin forzar el abandono de tareas | **PASS** |
| `RNF-USE-09/CA-01` | Una tarea principal por vista con agrupación visual clara | **PASS** |
| `RNF-EXP-01/CA-01` | Evaluaciones explican su cálculo basado en reglas sin emitir diagnóstico definitivo | **PASS** |
| `RNF-EXP-02/CA-01` | Distinción explícita de procedencia mediante `ProvenanceBadge` (`LOCAL`, `MOCK`, `GEMINI`, `FALLBACK`) | **PASS** |
| `RNF-EXP-03/CA-01` | Disclaimer explícito de no sustitución de profesionales ni de servicios de urgencia | **PASS** |
| `RNF-EXP-04/CA-01` | Respuestas y recursos citan la categoría de contenido / sustento psicoeducativo | **PASS** |
| `RNF-EXP-05/CA-01` | Previsualización de QR muestra exactamente campos, expiración y revocabilidad | **PASS** |
| `RNF-EXP-06/CA-01` | Contingencia segura sin alucinación cuando el copiloto no puede responder | **PASS** |

---

## 3. Declaración de Riesgo
`Risk: none`  
*(No se alteraron esquemas de base de datos ni contratos de API pública; se incorporó el componente accesible de procedencia `ProvenanceBadge`, la suite de pruebas y el checklist editorial).*
