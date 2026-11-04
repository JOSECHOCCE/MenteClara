# Evidencia CM-LLM-008: Consentimiento de IA, Recorrido Útil de Tareas y Resiliencia por Pérdida de Proveedor

## 1. Identificación y Objetivos
- **ID de Tarea:** CM-LLM-008 (Bloque F7 — RAG y Seis Tareas del Copiloto).
- **Especificación S12:** *"Cada tarea tiene recorrido útil; sin consent no invoca API; pérdida proveedor permite recursos/ficha (CM-LLM-008)."*
- **Requisitos Trazables:**
  - `RF-LLM-01` (CA-01, CA-02, CA-03): Aceptación explícita del aviso previo a la interacción, ruta visible hacia ayuda profesional/crisis y asociación a la versión vigente (v1.0).
  - `RF-LLM-02` (CA-01, CA-02, CA-03): Inicio desde menú guiado, exclusión de chat libre y límites explícitos de propósito.
  - `RNF-EXP-02` (CA-01): Distinción entre resultados de reglas y texto asistido por LLM.
  - `RNF-EXP-06` (CA-01): Explicación clara ante indisponibilidad o límite y alternativas sin inventar.
  - `HU-LLM-01` (CA-01): Aviso inicial de límites, rutas y alcance antes de continuar.
  - `HU-LLM-02` (CA-01, CA-02): Tareas permitidas y manejo seguro de solicitudes fuera de alcance.

---

## 2. Decisiones de Diseño e Implementación

### 2.1 Aviso Legal Versionado y Rutas Visibles de Emergencia (`GET /orientation/notice`)
- Implementado [`getCopilotAiNotice()`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/copilot.ts) y expuesto mediante el endpoint `GET /orientation/notice` en [`OrientationController`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/orientation/orientation.controller.ts).
- Retorna la versión vigente `1.0` de `ConsentCode.LLM_LIMITS` con límites de alcance (no es psicólogo ni terapeuta, no emite diagnósticos ni prescripciones) y las rutas directas de emergencia: Línea 113 opción 5 MINSA y Línea 100 (24h).

### 2.2 Compuerta de Consentimiento Estricta (Spec S12: "Sin consent no invoca API")
- En [`OrientationService.handleTaskRequest`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/orientation/orientation.service.ts), si el usuario carece de consentimiento activo (`llmAccepted: false` a través de [`ConsentService`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/identity/consent.service.ts) o `hasConsent: false` en payload):
  - **Comprobación Spy:** Se garantiza **0 llamadas al puerto de Gemini (`assistantPort.generateOrientation`)**.
  - Se retorna respuesta inmediata `outcome: "FALLBACK"`, `mode: "FALLBACK"`, `reasonCode: "CONSENT_REQUIRED"` instruyendo la revisión del aviso e indicando alternativas manuales (`OPEN_CAMPUS_RESOURCES`, `CONSULT_PROFESSIONAL`).
  - **Precedencia de Crisis:** Si la consulta expresa crisis activa, se deriva de inmediato al protocolo de emergencia independientemente del estado de consentimiento, sin invocar jamás a Gemini.

### 2.3 Recorrido Útil de las Seis Tareas Autorizadas
- Verificada la ejecución estructurada y delimitada de cada una de las 6 tareas autorizadas:
  1. `UNDERSTAND_ORIENTATION`: alcance y propósito psicoeducativo.
  2. `KNOW_VISIT_PROCESS`: duración (45-50 min), confidencialidad y pasos de la primera cita.
  3. `PREPARE_VISIT`: pautas prácticas y reflexión previa para la consulta presencial.
  4. `ORGANIZE_QUESTIONS`: dudas frecuentes sobre atención y confidencialidad.
  5. `EXPLORE_RESOURCE`: navegación asistida sobre recursos aprobados (o fallback sin alucinación).
  6. `GUIDED_BASIC_EXERCISE`: técnicas simples de respiración diafragmática.

### 2.4 Resiliencia ante Pérdida del Proveedor
- Ante desconexión o caída total del LLM (timeout, 429, 500, network error):
  - El copiloto retorna modo `FALLBACK` claro con alternativas hacia guías institucionales y profesionales colegiados.
  - Los módulos deterministas del sistema (fichas de preparación en `PreparationSheet`, pases QR en `QrPass`, simulador y evaluaciones) operan de forma 100% independiente y disponible (`RNF-DISP-02`).

---

## 3. Pruebas y Resultados de Verificación

```bash
# 1. Pruebas unitarias y de integración de consentimiento
$ pnpm --filter @campusmente/api test src/orientation/orientation-consent.spec.ts
Test Files  1 passed (1)
Tests       6 passed (6)
Duration    5.41s

# 2. Suite completa del módulo de orientación
$ pnpm --filter @campusmente/api test src/orientation/
Test Files  8 passed (8)
Tests       54 passed (54)
Duration    9.53s

# 3. Suite de contratos del copiloto
$ pnpm --filter @campusmente/contracts test src/copilot.spec.ts
Test Files  1 passed (1)
Tests       36 passed (36)
Duration    1.47s
```

- Total de pruebas en orientación: **54 pruebas pasando**.
- Total acumulado Bloque F7 en pruebas enfocadas: **113 pruebas pasando**.

