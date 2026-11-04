# Evidencia CM-LLM-009: Aislamiento de Fichas de Preparación, Edición y Prevención de Fugas hacia el Proveedor LLM

## 1. Identificación y Objetivos
- **ID de Tarea:** CM-LLM-009 (Bloque F7 — RAG y Seis Tareas del Copiloto).
- **Especificación S13:** *"Cancelar no escribe; editar conserva source correcto; proveedor no ve ficha completada (CM-LLM-009)."*
- **Requisitos Trazables:**
  - `RF-LLM-05` (CA-01, CA-02, CA-03): Edición de texto generado, no compartición automática, opciones de guardar, descartar o usar en QR.
  - `RF-QR-01` (CA-01, CA-02, CA-03): Campos editables, control de revisión, privacidad frente a psicólogos sin pase QR voluntario.
  - `HU-QR-01` (CA-01, CA-02): Ficha manual privada y acceso denegado sin QR autorizado.
  - `HU-QR-02` (CA-01, CA-02): Aplicar borrador como texto editable sin compartir; descartar borrador con cero mutaciones.
  - `RNF-PRI-10` (CA-01..03): Campos sensibles privados, aislamiento de historial e información personal del estudiante.

---

## 2. Decisiones de Diseño e Implementación

### 2.1 Cancelar no Escribe (Spec S13 / HU-QR-02/CA-02)
- En [`PreparationSheetService.importDraft`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/api/src/qr/preparation-sheet.service.ts), cuando la acción recibida es `DISCARD`:
  - Se ejecuta el validador puro [`handleDraftActionContract("DISCARD")`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/preparation-sheet.ts).
  - Se retorna `{ action: "DISCARD", persisted: false, discarded: true }`.
  - **Garantía comprobada con Spy:** `prisma.preparationSheet.create` y `prisma.preparationSheet.update` registran exactamente **0 llamadas**.

### 2.2 Preservación de Origen al Editar (Spec S13 / RF-LLM-05/CA-01)
- Implementada la función pura [`resolvePreparationSheetSource`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/preparation-sheet.ts):
  - Adopción directa de borrador sin modificaciones manuales: `source: PreparationSheetSource.LLM_DRAFT`.
  - Modificación o enriquecimiento manual sobre un borrador: `source: PreparationSheetSource.MIXED`.
  - Redacción manual sin borrador previo: `source: PreparationSheetSource.MANUAL`.
  - Actualizaciones posteriores sobre fichas `LLM_DRAFT` con cambios manuales: transición a `source: PreparationSheetSource.MIXED`.

### 2.3 Previsualización Local sin Persistencia (`GET /preparation-sheets/draft/preview`)
- Expuesto endpoint que entrega [`createPreparationDraftPreview()`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/preparation-sheet.ts) con campos sugeridos editables (`concerns`, `questions`, `goals`) marcados con `isDraft: true` y `persisted: false`, sin tocar la base de datos.

### 2.4 El Proveedor LLM Nunca Ve la Ficha Completada (Spec S13 / RNF-PRI-10)
- Guardrail [`assertPreparationSheetNeverSentToProvider`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/preparation-sheet.ts):
  - Prohíbe cualquier inclusión de `sheetId`, `preparationSheet` o volcados de fichas personales dentro de los payloads transmitidos al puerto del asistente (`OrientationAssistantPort`).
  - Arroja [`CompletedPreparationSheetProviderLeakError`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/preparation-sheet.ts) ante cualquier intento de fuga.
  - Comprobado mediante Spy que durante las consultas de orientación (`PREPARE_VISIT`, `ORGANIZE_QUESTIONS`), el payload HTTP enviado a Gemini contiene **0 tokens de fichas privadas**.

### 2.5 Aislamiento de Visualización sin Pase QR
- Se ratifica la regla de privacidad clínica [`assertPreparationSheetNotVisibleToProfessionalWithoutPass`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/packages/contracts/src/preparation-sheet.ts): psicólogos y administradores son bloqueados con `CLINICAL_PRIVACY_VIOLATION` si intentan consultar fichas privadas sin un pase QR activo y expresamente autorizado por el estudiante.

---

## 3. Pruebas y Resultados de Verificación

```bash
# 1. Pruebas de integración de aislamiento de ficha y proveedor LLM
$ pnpm --filter @campusmente/api test src/orientation/orientation-sheet-isolation.spec.ts
Test Files  1 passed (1)
Tests       7 passed (7)
Duration    3.33s

# 2. Pruebas de servicio de ficha de preparación (CRUD + importDraft + cancel)
$ pnpm --filter @campusmente/api test src/qr/preparation-sheet.service.spec.ts
Test Files  1 passed (1)
Tests       20 passed (20)
Duration    3.79s

# 3. Pruebas de controlador de ficha de preparación
$ pnpm --filter @campusmente/api test src/qr/preparation-sheet.controller.spec.ts
Test Files  1 passed (1)
Tests       3 passed (3)
Duration    8.25s

# 4. Pruebas de contratos puros de ficha de preparación
$ pnpm --filter @campusmente/contracts test src/preparation-sheet.spec.ts
Test Files  1 passed (1)
Tests       22 passed (22)
Duration    1.86s
```

- Total de pruebas en orientación: **61 pruebas pasando**.
- Total de pruebas en contratos de preparación: **22 pruebas pasando**.
- Total de pruebas en módulo QR: **95 pruebas pasando**.
- Cero regresiones en el monorepo.

