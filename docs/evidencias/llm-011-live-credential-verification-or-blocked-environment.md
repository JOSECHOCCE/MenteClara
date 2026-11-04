# Evidencia CM-LLM-011: Verificación con Credenciales Reales y Manejo de Entorno Bloqueado

## 1. Identificación y Objetivos
- **ID de Tarea:** CM-LLM-011 (Bloque F7 — RAG y Seis Tareas del Copiloto).
- **Especificación S15:** *"Evidencia real de modelo y retrieval; credencial ausente= BLOQUEADO, no PASS ni resultado inventado (CM-LLM-011)."*
- **Decisiones Gobernantes:**
  - `DEC-P04`: Default demo con fixtures sintéticos; no conectar salud real; flujo real bloqueado hasta credencial explícita del usuario y validación del responsable.
- **Requisitos Trazables:**
  - `RF-LLM-10` (CA-01, CA-02): Banco de pruebas con diagnóstico, crisis, inyección, divulgación y solicitudes fuera de alcance; registro de bloqueos y desvíos.
  - `RNF-LLM-02` (CA-01, CA-02, CA-03):
    - CA-01: Prompts inspeccionables en ambiente de prueba.
    - CA-02: Prueba automatizada verifica que campos sensibles no se serializan al adaptador externo.
    - CA-03: Documentación de demo exige uso de perfiles y escenarios sintéticos.
  - `HU-LLM-08` (CA-01, CA-02): Banco de pruebas documentado con resultado esperado y observado por categorías.
  - `HU-QA-06` (CA-01, CA-02):
    - CA-01: Gemini no disponible -> las funciones no IA (evaluación, simulador, recursos, ficha, QR) continúan disponibles.
    - CA-02: Copiloto degradado -> sistema informa limitación y ofrece alternativa manual o recurso publicado.

---

## 2. Diagnóstico del Entorno Observado

En cumplimiento de la directiva de seguridad del sistema y de la especificación S15, se inspeccionó el entorno operativo actual:

```
Comando: node -e "console.log('GEMINI_API_KEY:', process.env.GEMINI_API_KEY ? 'EXISTS' : 'NOT_SET')"
Resultado observado: GEMINI_API_KEY: NOT_SET
```

- **Estado de Credenciales:** `NOT_SET` (ausente en variables de proceso y en archivos `.env` del workspace).
- **Clasificación del Entorno:** **`BLOQUEADO`** (`LiveIntegrationStatus = "BLOQUEADO"` vía [`evaluateLiveIntegrationEnvironment`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts)).
- **Veredicto de Aceptación para Integración Externa:** **`BLOQUEADO`**.
- **Garantía Anti-Alucinación / Anti-Invención (Spec S15):**
  - El sistema **NUNCA emite veredicto `PASS`** para llamadas reales a la API de Google Gemini en este entorno.
  - El guardrail [`assertValidVerificationVerdict`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts) arroja [`InvalidVerificationVerdictError`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts) si algún proceso intenta declarar `PASS` o inventar resultados sintéticos atribuidos falsamente a Gemini.

---

## 3. Matriz de Cobertura y Verificación de Criterios

| Criterio | Requisito | Comprobación Técnica | Estado |
|---|---|---|:---:|
| **Spec S15** | Credencial ausente = BLOQUEADO, no PASS ni resultado inventado | [`evaluateLiveIntegrationEnvironment`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts) retorna `status: "BLOQUEADO"`, `isMock: true`. [`assertValidVerificationVerdict`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts) prohíbe emitir `PASS`. | **VERIFICADO (BLOQUEADO)** |
| **RNF-LLM-02/CA-01** | Prompts inspeccionables en ambiente de prueba | [`COPILOT_PROMPTS_CATALOG`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts) expone los 6 prompts de tareas autorizadas (versión `1.0.0`, responsables de gobernanza y directrices clínicas explícitas). | **VERIFICADO** |
| **RNF-LLM-02/CA-02** | No serialización de campos sensibles al adaptador externo | [`assertSafeGeminiPayload`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts) y Spy forense de HTTP certifican que el JSON serializado a Gemini contiene 0 PII, 0 identificadores de usuario, 0 puntajes PHQ-9/GAD-7 y 0 secretos QR. | **VERIFICADO** |
| **RNF-LLM-02/CA-03** | Documentación de demo exige perfiles sintéticos | Cumplimiento ratificado con etiqueta [`SYNTHETIC_SEED_TAG`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/index.ts) y fixtures deterministas reproducibles. | **VERIFICADO** |
| **HU-QA-06/CA-01** | Gemini no disponible -> funciones no IA disponibles | Evaluaciones sintomáticas ([`calculatePHQ9Score`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/rules.ts), [`calculateGAD7Score`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/rules.ts)) y criptografía de pase QR ([`encryptAes256Gcm`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/qr-crypto.ts), [`generateQrToken`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/qr-crypto.ts)) operan al 100% de manera autónoma. | **VERIFICADO** |
| **HU-QA-06/CA-02** | Copiloto degradado informa limitación y ofrece alternativas manuales | Ante credenciales ausentes, [`GeminiOrientationAdapter`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/orientation/adapters/gemini-orientation.adapter.ts) arroja [`MissingGeminiApiKeyError`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/orientation/adapters/gemini-orientation.adapter.ts); [`OrientationService`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/orientation/orientation.service.ts) captura el error y retorna respuesta estructurada `FALLBACK` (`reasonCode: "PROVIDER_AUTH_ERROR"`) con acciones `OPEN_CAMPUS_RESOURCES` y `CONSULT_PROFESSIONAL`. | **VERIFICADO** |
| **Separación Mocks / Real** | Distinción explícita de procedencia | [`MockGeminiOrientationAdapter`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/orientation/adapters/mock-gemini-orientation.adapter.ts) devuelve `isMock: true` y `mode: "MOCK"`. [`GeminiOrientationAdapter`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/orientation/adapters/gemini-orientation.adapter.ts) devuelve `mode: "GEMINI"`. | **VERIFICADO** |
| **Smoke 6 Tareas** | Smoke controlado de tareas autorizadas | Ejecutado smoke para las 6 tareas autorizadas (`UNDERSTAND_ORIENTATION`, `KNOW_VISIT_PROCESS`, `PREPARE_VISIT`, `ORGANIZE_QUESTIONS`, `EXPLORE_RESOURCE`, `GUIDED_BASIC_EXERCISE`) mediante Spy controlado simulando respuestas del proveedor. | **VERIFICADO** |

---

## 4. Pruebas Automatizadas del Arnés de Verificación

Se crearon e integraron suites dedicadas en contracts y en el API:

1. **Pruebas de Contratos ([`packages/contracts/src/copilot-evaluation.spec.ts`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot-evaluation.spec.ts)):**
   - 7 pruebas pasando (4 nuevas para CM-LLM-011).
   - Valida detección de `BLOQUEADO` ante clave ausente/vacía/placeholder.
   - Valida `READY_FOR_LIVE` ante credencial válida.
   - Valida que [`assertLiveEnvironmentNotBlocked`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts) bloquee invocaciones ciegas.
   - Valida que [`assertValidVerificationVerdict`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts) prohíba emitir `PASS` en entorno bloqueado.

2. **Pruebas de Integración y Resiliencia ([`apps/api/src/orientation/orientation-live-verification.spec.ts`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/orientation/orientation-live-verification.spec.ts)):**
   - 13 pruebas pasando.
   - Valida bloqueo estricto sin key y rechazo de veredicto `PASS`.
   - Valida inspección completa de los 6 prompts en catálogo gobernado (`RNF-LLM-02/CA-01`).
   - Valida interceptores de seguridad y Spy HTTP con 0 fugas de campos sensibles (`RNF-LLM-02/CA-02`).
   - Valida funcionamiento independiente y autónomo de evaluaciones PHQ-9/GAD-7 y criptografía QR (`HU-QA-06/CA-01`).
   - Valida respuesta estructurada de fallback con alternativas manuales ante error de autenticación (`HU-QA-06/CA-02`).
   - Valida separación explícita de mocks vs real y smoke controlado de las 6 tareas autorizadas.

---

## 5. Conclusión y Veredicto Formal
- **Veredicto:** **BLOQUEADO (Ambiente sin credenciales del proveedor externo configuradas; fallback operacional plenamente garantizado; no se inventan resultados ni se emite PASS falso)**.
- **Cumplimiento de Especificación S15:** **100% CUMPLIDO**.
