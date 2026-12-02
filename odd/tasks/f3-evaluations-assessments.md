# Bloque F3 — Evaluaciones e Instrumentos Clínicos

Feature: Evaluaciones psicométricas estructuradas, borradores progresivos con concurrencia optimista, derivación atómica de crisis y aislamiento clínico (Backend).
Branch: `feature/f3-evaluations-assessments`

## Specs

- S1: "Una evaluación referencia versiones inequívocas; no aceptar ítems de versión ajena ni cambiar configuración histórica (RF-EVAL-01, RF-EVAL-06, RF-RULE-07, HU-EVAL-01, HU-EVAL-02)."
- S2: "Retomar conserva respuestas/versiones; PATCH de revision vieja 409; borrador no genera resultado/QR automáticamente (RF-EVAL-01/CA-03, RF-EVAL-05, HU-EVAL-03)."
- S3: "DELETE procesado falla; dueño borra draft; retirada no aplica umbrales nuevos al borrador silenciosamente (RF-EVAL-08, HU-EVAL-04)."
- S4: "Rangos y obligatoriedad respetados; prefer-not-to-answer complementario no bloquea instrumentos completos (RF-EVAL-06/CA-01..03, HU-EVAL-02)."
- S5: "Completo válido produce 201; crítico produce guía 422 y sin orientación ordinaria; retry no duplica ni altera versión (RF-EVAL-07, RF-RULE-04, RF-CRISIS-05, HU-EVAL-05, HU-CRISIS-01)."
- S6: "StudentB/admin no ve detalle; cambio de reglas no altera resultado anterior; historial distingue CRISIS_ROUTED (RF-EVAL-09, RNF-SEC-03, RNF-SEC-04, HU-EVAL-06)."
- S7: "Reporte evidencia por caso con commit/env; fallos bloquean cierre F3; contador llamadas proveedor cero (RF-EVAL-10, RNF-AUD-01)."

## Tasks

- [x] **CM-EVA-001**: Modelar versiones fijadas y contratos de evaluación (linked `S1`, route `inline`, commit `33183ef`)
  - _Dependencias_: CM-RUL-001, CM-RUL-002, CM-CRI-002
  - _Superficies_: `prisma/schema.prisma`, `packages/contracts/src/assessment.ts`, `apps/api/src/assessment/`, `apps/api/test/`
  - _Criterios_: Modelos Prisma `Assessment`, `AssessmentInstrument`, `AssessmentAnswer`, `AssessmentResult`; fijación inmutable de versiones de instrumentos y reglas al iniciar el borrador (`RF-RULE-07/CA-01..02`); descargo formal Ley N° 30947 (`RF-EVAL-01/CA-02`); validación de consentimiento previo `GENERAL_PRIVACY` (422 `CONSENT_REQUIRED` si falta, `HU-EVAL-01/CA-02`); endpoints `POST /assessments/drafts` y `GET /assessments/drafts/:id` con Anti-IDOR (403); 19 pruebas nuevas (11 en contracts, 8 en API integración).
  - _Evidencia_: [`docs/evidencias/eva-001-fixed-versions-assessment-contracts.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/eva-001-fixed-versions-assessment-contracts.md)
- [x] **CM-EVA-002**: Guardar borrador progresivo y concurrencia optimista (linked `S2`, route `inline`, commit `205689d`)
  - _Dependencias_: CM-EVA-001, CM-CRI-002
  - _Superficies_: `packages/contracts/src/assessment.ts`, `apps/api/src/assessment/`, `apps/api/test/`
  - _Criterios_: DTOs `AssessmentAnswerInputDto` y `SaveAssessmentDraftDto`; validador puro `validateOptimisticRevision` (`RF-EVAL-05/CA-02`); endpoint `PATCH /assessments/drafts/:id` con Anti-IDOR (`RNF-SEC-04`); upsert progresivo de respuestas acumulativas (`HU-EVAL-03`); respuesta 409 Conflict ante revisión desactualizada (`S2`); detección temprana de señal crítica en borrador parcial (`phq9_9 > 0`) con registro inmutable en `AuditService` sin emitir puntuación diagnóstica prematura (`DEC-P02`, `RF-CRISIS-01/CA-01`); 11 pruebas nuevas (2 en contracts, 9 en API integración).
  - _Evidencia_: [`docs/evidencias/eva-002-progressive-draft-optimistic-concurrency.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/eva-002-progressive-draft-optimistic-concurrency.md)
- [x] **CM-EVA-003**: Descartar borrador y control de ciclo de vida (linked `S3`, route `inline`, commit `1199d8b`)
  - _Dependencias_: CM-EVA-001, CM-EVA-002
  - _Superficies_: `packages/contracts/src/assessment.ts`, `apps/api/src/assessment/`, `apps/api/test/`
  - _Criterios_: DTO `DiscardAssessmentResponseDto`; validador puro `canDiscardAssessment` (`RF-EVAL-08`, `S3`); endpoint `DELETE /assessments/drafts/:id` con Anti-IDOR (`RNF-SEC-04`, `HU-EVAL-04`); soft-delete clínico con `status: DISCARDED` y timestamp `discardedAt`; rechazo estricto con 409 Conflict ante evaluaciones `PROCESSED`, `SUBMITTED`, `CRISIS_ROUTED` o ya descartadas (`S3`); bloqueo de futuras modificaciones (PATCH) sobre borradores descartados; inmutabilidad de versiones fijadas; evento de auditoría `ASSESSMENT_DRAFT_DISCARDED` (`RNF-AUD-01`); 11 pruebas nuevas (3 en contracts, 8 en API integración).
  - _Evidencia_: [`docs/evidencias/eva-003-discard-draft-lifecycle-control.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/eva-003-discard-draft-lifecycle-control.md)
- [x] **CM-EVA-005**: Validar integridad y completitud en backend (linked `S4`, route `inline`, commit `fbf611b`)
  - _Dependencias_: CM-EVA-001, CM-EVA-002
  - _Superficies_: `packages/contracts/src/assessment.ts`, `apps/api/src/assessment/`, `apps/api/test/`
  - _Criterios_: DTOs `InstrumentCompletenessStatusDto` y `AssessmentIntegrityValidationResultDto`; validador puro `validateAssessmentDraftIntegrity` (`RF-EVAL-06/CA-01..03`, `S4`); endpoint `GET /assessments/drafts/:id/validation` con Anti-IDOR (`RNF-SEC-04`); validación de obligatoriedad en instrumentos estándar (PHQ9 y GAD7); comprobación de rangos Likert continuos [0..3]; tratamiento del ítem complementario opcional y marca voluntaria "Prefiero no responder" sin bloquear la completitud del borrador (`HU-EVAL-02`); 10 pruebas nuevas (4 en contracts, 6 en API integración).
  - _Evidencia_: [`docs/evidencias/eva-005-backend-integrity-completeness-validation.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/eva-005-backend-integrity-completeness-validation.md)
- [x] **CM-EVA-006**: Procesar envío completo con prioridad de crisis (linked `S5`, route `inline`, commit `44310ea`)
  - _Dependencias_: CM-EVA-001, CM-EVA-002, CM-EVA-005, CM-CRI-002, CM-RUL-001, CM-RUL-002
  - _Superficies_: `packages/contracts/src/assessment.ts`, `apps/api/src/assessment/`, `apps/api/src/common/filters/global-exception.filter.ts`, `apps/api/test/`
  - _Criterios_: DTOs `AssessmentResultItemDto`, `AssessmentSubmissionResponseDto`, `CrisisRoutedSubmissionResponse`; endpoint `POST /assessments/drafts/:id/submit` con Anti-IDOR (`RNF-SEC-04`); validación de integridad previa (422 `ASSESSMENT_INCOMPLETE` si faltan obligatorias, `RF-EVAL-06`); prioridad ética estructurada si `phq9_9 > 0` con transición a `CRISIS_ROUTED`, supresión total de orientación diagnóstica ordinaria (0 filas en `assessment_results`), respuesta 422 con contactos de emergencia (`DEC-P02`, `RF-CRISIS-05`, `HU-CRISIS-01`, `S5`); flujo ordinario completo con cálculo determinista de puntajes y niveles según umbrales normativos vigentes sin llamadas externas a LLM (`RF-EVAL-07`, `RF-RULE-04`), persistencia de `AssessmentResult` y respuesta 201 Created (`HU-EVAL-05`); reintentos idempotentes sobre `PROCESSED` y `CRISIS_ROUTED` sin duplicar resultados ni alterar versiones fijadas (`S5`); 8 pruebas nuevas en API integración (39 en total en suite).
  - _Evidencia_: [`docs/evidencias/eva-006-submit-processing-crisis-priority.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/eva-006-submit-processing-crisis-priority.md)
- [x] **CM-EVA-008**: Consultar historial de evaluaciones y detalle auditado (linked `S6`, route `inline`, commit `77fd200`)
  - _Dependencias_: CM-EVA-001, CM-EVA-006
  - _Superficies_: `packages/contracts/src/assessment.ts`, `apps/api/src/assessment/`, `apps/api/test/`
  - _Criterios_: DTOs `AssessmentHistoryItemDto`, `AssessmentHistoryResponseDto`, `AssessmentDetailResponseDto`; endpoint `GET /assessments/my-history` que lista evaluaciones y distingue `CRISIS_ROUTED` (`crisisRouted: true`, supresión de orientación diagnóstica ordinaria) vs `PROCESSED` (`RF-EVAL-09`, `HU-EVAL-06`, `S6`); endpoint `GET /assessments/:id/results` con salvaguarda Anti-IDOR (`RNF-SEC-04`, 403 Forbidden para StudentB) y salvaguarda de Privacidad Clínica (`RNF-SEC-03`, 403 Forbidden para Admin TI); inmutabilidad histórica garantizada donde cambios futuros a reglas del sistema no recalculan ni mutan el resultado anterior fijado (`RF-RULE-07`, `S6`); 9 pruebas nuevas en API integración (48 en total en suite).
  - _Evidencia_: [`docs/evidencias/eva-008-assessment-history-audited-detail.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/eva-008-assessment-history-audited-detail.md)
- [x] **CM-EVA-009**: Probar flujo completo y auditoría final (linked `S7`, route `inline`, commit `cae54b4`)
  - _Dependencias_: CM-EVA-001, CM-EVA-002, CM-EVA-003, CM-EVA-005, CM-EVA-006, CM-EVA-008
  - _Superficies_: `apps/api/test/assessment-draft.api.spec.ts`, `docs/evidencias/eva-009-end-to-end-flow-and-final-audit.md`
  - _Criterios_: Verificación de ciclo de vida completo de extremo a extremo: consentimiento -> borrador con versiones fijadas -> guardado progresivo con revisión optimista -> detección temprana de crisis parcial -> validación de integridad -> envío con cálculo determinista local o derivación a crisis 422 -> reintentos idempotentes -> descarte seguro -> consulta de historial -> consulta de detalle auditado con Anti-IDOR y Privacidad Clínica; auditoría final verificando que las llamadas a proveedores externos de IA/LLM son estrictamente CERO (`providerCalls === 0`, `RF-EVAL-10`, `RNF-AUD-01`, `RNF-LLM-02`, `S7`); 51 pruebas en suite API, 20 en contracts, 100% de éxito, cero fallos bloqueantes para cierre de F3.
  - _Evidencia_: [`docs/evidencias/eva-009-end-to-end-flow-and-final-audit.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/eva-009-end-to-end-flow-and-final-audit.md)

## Log

- **L1 (Original):** "si" -> Autorización explícita para iniciar el bloque F3 (Evaluaciones e Instrumentos Clínicos) en backend con TDD estricto y deferral de frontend.
