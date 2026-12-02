# Feature: F2 — Contenido Psicoeducativo, Motor de Reglas e Instrumentos Clínicos, Protocolo de Crisis

- **Documento:** `odd/tasks/f2-content-rules-crisis.md`
- **Topic Engram:** `odd/f2-content-rules-crisis/tasks`
- **Bloque:** F2 (CM-CNT-001 a CM-CNT-008, CM-RUL-001 a CM-RUL-006, CM-CRI-001 a CM-CRI-006)
- **Modo TDD:** ON para contratos, modelos, validaciones y motores deterministas de cálculo
- **Estado global:** EN_CURSO

---

## 1. Contexto y Objetivo

El objetivo del bloque F2 es implementar la base clínica, psicoeducativa y de seguridad inmediata de CampusMente v2:

1. **Contenido Psicoeducativo versionado y trazable (`CM-CNT`):** Modelos relacionales con control estricto de versiones, estados de ciclo de vida (`DRAFT`, `IN_REVIEW`, `APPROVED`, `PUBLISHED`, `ARCHIVED`), fuentes clínicas/académicas obligatorias, revisiones por pares y preparación para el motor RAG.
2. **Motor de Reglas Clínicas e Instrumentos (`CM-RUL`):** Catálogo formal de instrumentos psicométricos estandarizados (PHQ-9 para sintomatología depresiva, GAD-7 para ansiedad), con cálculo determinista local de severidad sin dependencias de red ni cajas negras.
3. **Protocolo de Crisis y Seguridad Inmediata (`CM-CRI`):** Detección incondicional de señales críticas (ideación suicida en ítem 9 de PHQ-9 o crisis explícita) con prioridad ética absoluta (Ley N° 30947, DEC-P02), derivación garantizada a la Línea 113 / Bienestar UNSCH y registro mínimo inmutable.

---

## 2. Restricciones y Contratos

1. **Aislamiento clínico:** El contenido en borrador (`DRAFT`) o revisión (`IN_REVIEW`) jamás es visible a estudiantes ni indexable por el motor RAG (`RF-CONT-03/CA-01`).
2. **Fuente obligatoria:** Todo contenido publicado debe contar con fuente bibliográfica/clínica verificable y responsable registrado (`RF-CONT-06/CA-01`).
3. **Inmutabilidad de versiones publicadas:** Una versión en estado `PUBLISHED` o `ARCHIVED` no se sobrescribe in situ; cualquier actualización genera una nueva versión secuencial (`RNF-MOD-05/CA-01`).
4. **Trazabilidad temporal:** Debe ser posible determinar con exactitud qué versión estuvo vigente en cualquier fecha histórica (`RF-CONT-06/CA-02`).
5. **Cálculo local y determinista:** La puntuación y clasificación de PHQ-9 y GAD-7 se computan en backend/contratos sin invocaciones a modelos de lenguaje (`RNF-REL-01`).
6. **Prioridad ética de crisis:** La detección de riesgo vital activa respuestas prioritarias e incondicionales (`DEC-P02`).

---

## 3. Plan de Tareas del Bloque F2

### A. Contenido Psicoeducativo Versionado

- [x] **CM-CNT-001**: Modelar contenido versionado y metadatos (commit `2dac22f`)
  - _Dependencias_: CM-FND-005, CM-IDN-005
  - _Superficies_: `packages/contracts/`, `prisma/schema.prisma`, `apps/api/`
  - _Criterios_: Modelos relacionales `ContentResource`, `ContentVersion`, `ContentReview` en Prisma; enums y esquemas Zod en contratos (`ContentCategory`, `ContentResourceType`, `ContentVersionStatus`, `ContentReviewDecision`); fuente obligatoria (`RF-CONT-06/CA-01`); visibilidad de borradores (`RF-CONT-03/CA-01`); inmutabilidad de versión publicada; 20 pruebas nuevas (11 en contracts, 9 en API).
  - _Evidencia_: [`docs/evidencias/cnt-001-content-model-metadata.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/cnt-001-content-model-metadata.md)
- [x] **CM-CNT-002**: Crear y editar borradores de recursos (commit `13a3913`)
  - _Dependencias_: CM-CNT-001, CM-SEC-003
  - _Superficies_: `packages/contracts/`, `apps/api/src/content/`, `apps/api/test/`
  - _Criterios_: Endpoints de autoría de borradores por roles autorizados (`PSYCHOLOGIST`, `CLINICAL_REVIEWER`, `ADMIN`); generación de slug; guardado en estado `DRAFT` no visible para estudiantes (`RF-CONT-03/CA-01`); inmutabilidad in situ de versiones publicadas (`RNF-MOD-05`); fuente obligatoria (`RF-CONT-06/CA-01`); 19 pruebas nuevas (9 unitarias, 10 de integración API).
  - _Evidencia_: [`docs/evidencias/cnt-002-draft-creation-edition.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/cnt-002-draft-creation-edition.md)
- [x] **CM-CNT-003**: Enviar a revisión, aprobar o devolver correcciones (commit `c8049bd`)
  - _Dependencias_: CM-CNT-002, CM-SEC-004
  - _Superficies_: `packages/contracts/`, `apps/api/src/content/`, `apps/api/test/`
  - _Criterios_: Transiciones de estado `DRAFT` / `CHANGES_REQUESTED` -> `IN_REVIEW` -> `APPROVED` / `CHANGES_REQUESTED` / `ARCHIVED`; segregación estricta de funciones y prohibición de autorrevisión por pares (`isSelfReview`); registro inmutable en `ContentReview`; autorización clínica (`CLINICAL_REVIEWER`, `ADMIN`); aislamiento frente a estudiantes (`RF-CONT-03/CA-01`); 26 pruebas nuevas (4 en contracts, 11 unitarias, 11 de integración API).
  - _Evidencia_: [`docs/evidencias/cnt-003-review-approval-changes.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/cnt-003-review-approval-changes.md)
- [x] **CM-CNT-004**: Publicar, reemplazar y archivar versiones (commit `8dc7662`)
  - _Dependencias_: CM-CNT-003, CM-SEC-005
  - _Superficies_: `packages/contracts/`, `apps/api/src/content/`, `apps/api/test/`
  - _Criterios_: Publicación de versión aprobada (`APPROVED` -> `PUBLISHED`); actualización atómica de `currentVersionId`; archivado atómico de versiones obsoletas previas; trazabilidad de vigencia (`validFrom`, `validTo`, `publishedAt`); visibilidad dinámica de estudiantes (`RF-CONT-03/CA-01`); 16 pruebas nuevas (2 en contracts, 5 unitarias, 9 de integración API).
  - _Evidencia_: [`docs/evidencias/cnt-004-publish-replace-archive.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/cnt-004-publish-replace-archive.md)
- [ ] **CM-CNT-005**: Construir panel de edición, revisión y publicación
  - _Dependencias_: CM-CNT-004, CM-FND-011
  - _Superficies_: `apps/web/`
- [x] **CM-CNT-006**: Consultar biblioteca con filtros y búsqueda (commit `7d5828f`)
  - _Dependencias_: CM-CNT-004, CM-SEC-007
  - _Superficies_: `packages/contracts/`, `apps/api/src/content/`, `apps/api/test/`
  - _Criterios_: Catálogo de biblioteca pública/estudiante (`GET /content/library`) y detalle por slug (`GET /content/library/:slug`); aislamiento estricto de borradores y archivados (`RF-CONT-03/CA-01`); filtros por `category`, `resourceType` y búsqueda `q`; fuente obligatoria en detalle (`RF-CONT-06/CA-01`); paginación canónica; acceso abierto `@Public()`; 22 pruebas nuevas (5 en contracts, 4 unitarias, 13 de integración API).
  - _Evidencia_: [`docs/evidencias/cnt-006-library-search-filters.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/cnt-006-library-search-filters.md)
- [ ] **CM-CNT-007**: Construir biblioteca y fuentes visibles
  - _Dependencias_: CM-CNT-006, CM-FND-011
  - _Superficies_: `apps/web/`
- [x] **CM-CNT-008**: Preparar catálogo demo y revisión de textos (commit `7491fa4`)
  - _Dependencias_: CM-CNT-001, CM-IDN-009
  - _Superficies_: `scripts/seeders/`, `apps/api/`
  - _Criterios_: Seeder modular `contentSeeder` (`SeedModuleId.F6_CONTENT`) con 7 recursos sintéticos (6 publicados y 1 borrador de aislamiento); marcador obligatorio `SYNTHETIC_SEED_TAG` (`RNF-PRI-08`); fuentes clínicas/académicas formales (MINSA, OMS, OPS, UNSCH); textos pedagógicos empáticos no patologizantes; idempotencia estricta y reset acotado (`CM-FND-012`); registro en `defaultSeedRegistry`; 7 pruebas automatizadas nuevas.
  - _Evidencia_: [`docs/evidencias/cnt-008-demo-catalog-seeders.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/cnt-008-demo-catalog-seeders.md)

### B. Motor de Reglas Clínicas e Instrumentos

- [x] **CM-RUL-001**: Fijar catálogo/versiones de instrumentos (PHQ-9, GAD-7) (commit `c4eb73b`)
  - _Dependencias_: CM-CNT-001, CM-IDN-005
  - _Superficies_: `packages/contracts/`, `prisma/schema.prisma`, `apps/api/src/assessment/`, `apps/api/test/`
  - _Criterios_: Catálogo canónico PHQ-9 (9 ítems ordenados, opciones 0..3, señal crítica en ítem 9 `phq9_9` para derivación a crisis, sin afirmaciones diagnósticas, RF-EVAL-02); GAD-7 (7 ítems ordenados, opciones 0..3, RF-EVAL-03); preguntas complementarias identificadas con opción "Prefiero no responder" que no alteran diagnóstico (RF-EVAL-04); modelos `ClinicalInstrument` e `InstrumentVersion` en Prisma; contrato público `GET /instruments/active` y `GET /instruments/:code`; 32 pruebas nuevas (16 en contracts, 8 en DMMF/DTOs, 8 en API integración).
  - _Evidencia_: [`docs/evidencias/rul-001-instrument-catalog-versions.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/rul-001-instrument-catalog-versions.md)
- [x] **CM-RUL-002**: Gestionar configuraciones por instrumento (commit `a4b66a2`)
  - _Dependencias_: CM-RUL-001, CM-SEC-002, CM-SEC-003
  - _Superficies_: `packages/contracts/`, `prisma/schema.prisma`, `apps/api/src/detection/`, `apps/api/test/`
  - _Criterios_: Validación matemática pura de rangos continuos sin solapamientos ni brechas (0..27 para PHQ-9, 0..21 para GAD-7, RF-RULE-06/CA-01, CA-02); modelo `RuleConfiguration` en Prisma; matriz de estados y roles (`PSYCHOLOGIST`, `CLINICAL_REVIEWER`, `ADMIN`, RF-RULE-06/CA-03); inmutabilidad y archivado atómico en publicación de nuevas reglas (RNF-MOD-03, RNF-MOD-05); 25 pruebas nuevas (11 en contracts, 5 en DMMF/DTOs, 9 en API integración).
  - _Evidencia_: [`docs/evidencias/rul-002-rule-configurations-management.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/rul-002-rule-configurations-management.md)
- [x] **CM-RUL-003**: Calcular PHQ-9 localmente (commit `eb90a02`)
  - _Dependencias_: CM-RUL-001, CM-RUL-002, CM-SEC-004
  - _Superficies_: `packages/contracts/`, `apps/api/src/detection/`, `apps/api/test/`
  - _Criterios_: Cómputo local determinista de los 9 ítems del PHQ-9 (suma directa 0..27, RF-RULE-01/CA-01); inclusión de respuestas complementarias asociadas sin alteración del puntaje psicométrico (RF-RULE-01/CA-02); detección incondicional de señal crítica en ítem 9 > 0 para protocolo de crisis (RF-RULE-01/CA-03, RF-EVAL-02/CA-03) con registro en `AuditService`; alto desempeño local < 50ms sin cajas negras (RNF-REL-01); descargo legal según Ley N° 30947; 18 pruebas nuevas (9 en contracts, 9 en API integración).
  - _Evidencia_: [`docs/evidencias/rul-003-phq9-local-calculation.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/rul-003-phq9-local-calculation.md)
- [x] **CM-RUL-004**: Calcular GAD-7 localmente (commit `537fc5b`)
  - _Dependencias_: CM-RUL-001, CM-RUL-002, CM-SEC-004
  - _Superficies_: `packages/contracts/`, `apps/api/src/detection/`, `apps/api/test/`
  - _Criterios_: Cómputo local determinista de los 7 ítems del GAD-7 (suma directa 0..21, RF-RULE-02/CA-01); inclusión de respuestas complementarias asociadas sin alteración del puntaje psicométrico (RF-RULE-02/CA-02); umbrales canónicos estandarizados o vigentes en la configuración publicada (RF-RULE-02/CA-03); alto desempeño local < 50ms sin cajas negras (RNF-REL-01); descargo legal según Ley N° 30947; 17 pruebas nuevas (8 en contracts, 9 en API integración).
  - _Evidencia_: [`docs/evidencias/rul-004-gad7-local-calculation.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/rul-004-gad7-local-calculation.md)
- [x] **CM-RUL-005**: Clasificar y explicar con plantillas versionadas (commit `9be2924`)
  - _Dependencias_: CM-RUL-003, CM-RUL-004
  - _Superficies_: `packages/contracts/`, `apps/api/src/detection/`, `apps/api/test/`
  - _Criterios_: Explicabilidad orientativa sin tecnicismos ni afirmaciones patologizantes (RF-RULE-03); plantillas versionadas inmutables por instrumento y nivel de severidad (RF-RULE-04); derivación ética prioritaria ante señal crítica en ítem 9 (HU-EVAL-05); descargo legal formal de Ley N° 30947; endpoint seguro `POST /evaluations/explain`; 14 pruebas nuevas (5 en contracts, 9 en API integración).
  - _Evidencia_: [`docs/evidencias/rul-005-orientation-explanation-templates.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/rul-005-orientation-explanation-templates.md)
- [ ] **CM-RUL-006**: Construir panel de instrumentos y reglas

### C. Protocolo de Crisis y Seguridad Inmediata

- [x] **CM-CRI-001**: Versionar protocolo y contactos demo (commit `f0e25d6`)
  - _Dependencias_: CM-CNT-001, CM-IDN-005
  - _Superficies_: `packages/contracts/src/crisis.ts`, `prisma/schema.prisma`, `apps/api/src/crisis/`, `apps/api/test/`
  - _Criterios_: Modelos relacionales `CrisisProtocol`, `CrisisProtocolVersion`, `EmergencyContact` en Prisma; contratos y validadores puros en `@campusmente/contracts`; contactos oficiales reales peruanos verificados sin inventar números (Línea 113 opción 5 MINSA, Bienestar UNSCH, SAMU 106, PNP 105, RF-CRISIS-04/CA-01); fuente obligatoria (`RF-CRISIS-07/CA-02`); fecha de validación profesional (`RF-CRISIS-04/CA-02`); advertencia clara si demo sin validar (`RF-CRISIS-04/CA-03`); protocolo no revisado no publica (`RF-CRISIS-07/CA-01`); archivado atómico de versión anterior (`RNF-MOD-05`); acceso público directo para auxilio urgente (`@Public()`, HU-CRISIS-02, HU-CRISIS-03); 29 pruebas nuevas (12 en contracts, 8 en DMMF/DTOs, 9 en integración API).
  - _Evidencia_: [`docs/evidencias/cri-001-protocol-contacts-versioning.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/cri-001-protocol-contacts-versioning.md)
- [x] **CM-CRI-002**: Crear política de señal crítica independiente (commit `0155f69`)
  - _Dependencias_: CM-RUL-001, CM-CRI-001
  - _Superficies_: `packages/contracts/src/crisis-policy.ts`, `apps/api/src/crisis/`, `apps/api/test/`
  - _Criterios_: Detección determinista estructurada del ítem 9 de PHQ-9 (`phq9_9 > 0`) en borrador parcial sin emitir score final prematuro (`DEC-P02`, `RF-CRISIS-01/CA-01`); detector textual documentado con 8 patrones canónicos de alto riesgo (`RF-CRISIS-02`, `HU-CRISIS-01`); mitigación de Falsos Positivos con lista blanca de modismos y metáforas coloquiales académicas; tratamiento de negaciones con salvaguarda conservadora (`CONSERVATIVE_SAFETY`); bloqueo absoluto de llamadas a Gemini Free Tier (`RF-RULE-04/CA-01`, `RF-CRISIS-02/CA-01`); inyección de guía prioritaria activa y registro inmutable mínimo en `AuditService` (`CRITICAL_SIGNAL_DETECTED`, `CRITICAL_TEXT_INTERCEPTED`); 23 pruebas nuevas (14 en contracts, 9 en integración API).
  - _Evidencia_: [`docs/evidencias/cri-002-independent-critical-signal-policy.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/cri-002-independent-critical-signal-policy.md)
- [x] **CM-CRI-003**: Exponer guía urgente y fallback fijo (commit `003f8c4`)
  - _Dependencias_: CM-CRI-001, CM-CRI-002
  - _Superficies_: `packages/contracts/src/crisis.ts`, `apps/api/src/crisis/`, `apps/api/test/`
  - _Criterios_: Fallback fijo compilado inmutable a prueba de caídas de red o base de datos (`STATIC_HARD_FALLBACK_CRISIS_GUIDANCE`, RNF-DISP-01/CA-01); despatologización formal sin afirmaciones diagnósticas (RF-CRISIS-03/CA-01); contactos reales oficiales (Línea 113 opción 5 MINSA, SAMU 106, Policía 105, Bienestar UNSCH 066-312230, RF-CRISIS-04/CA-01); rutas y recursos seguros de retorno (`CANONICAL_SAFE_RETURN_RESOURCES`, RF-CRISIS-03/CA-03); endpoint autenticado `GET /crisis/guidance` (401 sin sesión, 200 OK con sesión); evento de auditoría `CRISIS_GUIDANCE_CONSULTED`; 11 pruebas nuevas (4 en contracts, 7 en API integración).
- [x] **CM-CRI-004**: Registrar eventos y acknowledgement mínimos (commit `2d963c8`)
  - _Dependencias_: CM-CRI-002, CM-SEC-004
  - _Superficies_: `prisma/schema.prisma`, `packages/contracts/src/crisis.ts`, `apps/api/src/crisis/`, `apps/api/test/`
  - _Criterios_: Modelo relacional `CrisisEvent` en Prisma; contratos y validadores en `@campusmente/contracts`; minimización de datos estricta sin narrativa sensible (RF-CRISIS-06/CA-01, RNF-PRI-04); salvaguarda Anti-IDOR para restringir acceso y edición a eventos propios (RF-CRISIS-06/CA-02); respuesta formal con `clinicalResolution: false` distinguiendo confirmación técnica de atención clínica (DEC-P02); endpoints `POST /crisis/events`, `POST /crisis/events/:id/acknowledge`, `GET /crisis/events/my-recent`; eventos de auditoría `CRISIS_EVENT_TRIGGERED` y `CRISIS_EVENT_ACKNOWLEDGED` sin texto crítico (RNF-AUD-03); 13 pruebas nuevas (4 en contracts, 9 en API integración).
  - _Evidencia_: [`docs/evidencias/cri-004-minimal-events-acknowledgement.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/cri-004-minimal-events-acknowledgement.md)
- [ ] **CM-CRI-005**: Construir pantalla prioritaria y ayuda manual
- [ ] **CM-CRI-006**: Construir panel de protocolo y contactos

---

## 4. Registro de Evidencias

_(Se registrarán las evidencias conforme se complete cada tarjeta)._

---

## 5. Log

- **L1 (Original):** "ADELANTE" -> Autorización explícita para iniciar el bloque F2, arrancando con la tarea `CM-CNT-001`.
