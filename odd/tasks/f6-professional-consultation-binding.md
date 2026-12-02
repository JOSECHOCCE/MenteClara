# Bloque F6 — Consulta Profesional y Vinculación

Feature: Control de acceso profesional, consulta y vinculación atómica de pases QR, auditoría minimizada y registro de atención operativa (Backend).
Branch: `feature/f6-professional-consultation-binding`

## Specs

- S1: "Student/admin sin rol no acceden API/panel; rol quitado corta sesión ya existente (RF-PSY-01, RF-PSY-07, HU-PSY-01)."
- S2: "Dos psicólogos concurrentes solo uno recibe datos; mismo reabre; distinto403; revocado/expirado410; nunca campos extra (RF-PSY-03, RF-PSY-04, RF-PSY-07, RNF-REL-07, HU-PSY-02)."
- S3: "Consulta exitosa/fallida registra categoría; ningún log contiene ficha/token; admin ve solo auditoría minimizada (RF-PSY-05, RNF-AUD-03, HU-PSY-03)."
- S4: "Marcar conserva CONSULTED/reapertura; otro profesional no marca; no crea notas ni diagnóstico (RF-PSY-04, RF-PSY-06, HU-PSY-02, HU-PSY-04)."
- S5: "Casos TC-QR-REV01..08 ejecutados; seguridad de binding comprobada sin mocks de transacción (HU-QA-03, RNF-REL-08)."

## Tasks

- [x] **CM-PSY-001**: Preparar acceso y panel profesional (linked `S1`, route `inline`, commit `ecdb2e5`, evidence: `docs/evidencias/psy-001-professional-access-panel.md`)
- [x] **CM-PSY-003**: Consultar y vincular primer psicólogo atómicamente (linked `S2`, route `inline`, commit `5168a93`, evidence: `docs/evidencias/psy-003-atomic-first-psychologist-binding.md`)
- [x] **CM-PSY-004**: Auditar consultas e intentos sin FK inventada (linked `S3`, route `inline`, commit `dd066f6`, evidence: `docs/evidencias/psy-004-audit-qr-consultations-attempts-no-invented-fk.md`)
- [x] **CM-PSY-005**: Mostrar resumen consentido y marcar atención (linked `S4`, route `inline`, commit `5222765`, evidence: `docs/evidencias/psy-005-mark-attended-no-clinical-data-reopen-safe.md`)
- [x] **CM-PSY-006**: Verificar flujo QR profesional de extremo a extremo (linked `S5`, route `inline`, commit `e71ad76`, evidence: `docs/evidencias/psy-006-e2e-qr-flow-verification.md`)

## Log

- **L1 (Original):** "adelante" -> Autorización explícita para iniciar el bloque F6 (Consulta Profesional y Vinculación — Backend) con ejecución estricta tarea por tarea.
- **L2 (CM-PSY-001):** Implementado control de acceso profesional y panel en servidor con endpoints GET /professional/profile y GET /professional/status protegidos con @Roles(UserRole.PSYCHOLOGIST). Denegación estricta 403 Forbidden a estudiantes y administradores sin rol psicólogo, bloqueo a cuentas suspendidas, corte inmediato de sesión activa si el rol o estado es revocado en base de datos, y registro de auditoría inmutable PROFESSIONAL_ACCESS_VERIFIED. 20 nuevas pruebas pasando (10 en contracts + 10 en api), 919 acumuladas en el monorepo.
- **L3 (CM-PSY-003):** Implementada consulta y vinculación atómica al primer psicólogo (POST /professional/qr-passes/consult). Transacción atómica Prisma updateMany garantizando exclusividad y resolviendo concurrencia (segundo competidor recibe 403 Forbidden BOUND_TO_ANOTHER_PROFESSIONAL). Idempotencia y reapertura legítima sin mutación para el mismo profesional. Rechazo 410 Gone ante pases revocados o expirados. Cero exposición de secretos o datos clínicos crudos en proyección (assertConsultResponseHasNoSecrets). 17 nuevas pruebas pasando (9 en contracts + 8 en api), acumulando 936 en el monorepo.
- **L4 (CM-PSY-004):** Implementada auditoría completa de consultas e intentos para pases QR. Registro sin FK inventada (entityId null) en tokens desconocidos, categorización cerrada (SUCCESS, NOT_FOUND, REVOKED, EXPIRED, ALREADY_BOUND, CONFLICT), validador assertAuditLogHasNoSensitiveData que garantiza cero tokens ni datos clínicos en logs, y endpoint administrativo GET /admin/audit/qr-passes con @Roles(UserRole.ADMIN) restringido a administradores activos. 20 nuevas pruebas pasando (10 en contracts + 10 en api), acumulando 956 en el monorepo.
- **L5 (CM-PSY-005):** Implementado endpoint de marcado de atención operativa POST /professional/qr-passes/:id/attend (y alias /mark-attended). Preservación estricta del estado CONSULTED (attendedAt es no terminal y permite reaperturas continuadas), exclusividad de marcado (403 Forbidden para psicólogos no vinculados), idempotencia y prevención de duplicados, rechazo 400 Bad Request si el pase no fue consultado o si incluye notas clínicas o diagnóstico (assertNoClinicalNotesOrDiagnosis), rechazo 410 Gone ante revocación o expiración, y auditoría append-only QR_PASS_ATTENDED. 20 nuevas pruebas pasando (11 en contracts + 9 en api), acumulando 976 en el monorepo.
- **L6 (CM-PSY-006):** Ejecutada y verificada la suite de integración de extremo a extremo para el flujo profesional de QR (apps/api/src/professional/professional-flow.spec.ts), cubriendo la matriz completa de casos TC-QR-REV01..10: flujo nominal con binding atómico al primer psicólogo (TC-QR-REV01), reapertura legítima sin mutación en base de datos (TC-QR-REV02), rechazo 403 Forbidden a segundo profesional (TC-QR-REV03), carrera concurrente real con Promise.allSettled donde exactamente uno gana el binding y el competidor recibe 403 (TC-QR-REV04), pase revocado deniega con 410 Gone (TC-QR-REV05), pase expirado deniega con 410 Gone (TC-QR-REV06), token manipulado deniega con 404 NotFound y auditoría sin FK inventada (TC-QR-REV07), usuario sin rol denegado con 403 (TC-QR-REV08), marcado de atención operativa preservando CONSULTED e impidiendo notas clínicas (TC-QR-REV09), y consulta de auditoría administrativa minimizada sin fuga de datos sensibles (TC-QR-REV10). 10 nuevas pruebas pasando, acumulando 986 en el monorepo y completando el 100% de las tareas backend del Bloque F6.
