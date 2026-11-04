# Bloque F9 — Verificación Integrada de Calidad
Feature: Auditoría transversal de accesibilidad, rendimiento, resiliencia a redes lentas, compatibilidad multidispositivo, seguridad, arquitectura de contratos, ética editorial y tolerancia a fallos.
Branch: `feature/f9-quality-verification`

## Specs

- S1: "Reporte por flujo y criterio, defectos corregidos o bloqueo; axe solo no acredita todo (CM-QAL-001)."
- S2: "Informe muestra muestras suficientes y p95<metas o bloqueos; diez repeticiones exploratorias no acreditan capacidad productiva (CM-QAL-002)."
- S3: "Borrador/checklist/ficha no pierden confirmado; QR/envío no duplicados; error no expone stack (CM-QAL-003)."
- S4: "Recorridos sin overflow horizontal; matriz de motor/dispositivo con resultados reales y limitaciones (CM-QAL-004)."
- S5: "Ningún fallo crítico abierto; reporte por control con evidencia real, sin declarar prueba de penetración profesional (CM-QAL-005)."
- S6: "No endpoints documentados ausentes sin pendiente; no imports invertidos; lista diff contrato-real resuelta (CM-QAL-006)."
- S7: "Checklist editorial con capturas; no diagnóstico ni promesas; usuario distingue local/mock/Gemini real (CM-QAL-007)."
- S8: "Flujos centrales continúan en caída parcial; DB ausente estado claro sin inventar contacto; mantenimiento no se confunde con cierre clínico (CM-QAL-008)."

## Tasks

- [x] **CM-QAL-001**: Verificar accesibilidad en todos los flujos (linked `S1`, route `inline`, commit `de47065`)
- [x] **CM-QAL-002**: Medir rendimiento con protocolo reproducible (linked `S2`, route `inline`, commit `a208063`)
- [x] **CM-QAL-003**: Verificar conexión lenta y reintentos (linked `S3`, route `inline`, commit `c93f503`)
- [x] **CM-QAL-004**: Verificar móvil y navegadores soportados (linked `S4`, route `inline`, commit `8adb819`)
- [x] **CM-QAL-005**: Auditar seguridad integrada y privacidad (linked `S5`, route `inline`, commit `981a9c7`)
- [ ] **CM-QAL-006**: Comprobar arquitectura y contratos completos (linked `S6`, route `inline`, commit `pending`)
- [ ] **CM-QAL-007**: Comprobar transparencia y lenguaje del producto (linked `S7`, route `inline`, commit `pending`)
- [ ] **CM-QAL-008**: Verificar resiliencia y mantenimiento (linked `S8`, route `inline`, commit `pending`)

## Log

- **L1 (Original):** "adelante" -> Autorización explícita para iniciar el Bloque F9 (Verificación Integrada de Calidad) con ejecución estricta tarea por tarea bajo TDD y ODD, iniciando con CM-QAL-001.
- **L2 (CM-QAL-001 Completado):** Verificación integral de accesibilidad web (WCAG 2.1 AA / RNF-ACC-01 a RNF-ACC-08). Corregidos DEF-ACC-01 (tecla Escape en modal de privacidad) y DEF-ACC-02 (aria-hidden decorativo en home). Creada suite apps/web/src/app/accessibility.spec.tsx (17/17 pruebas pasadas), reporte docs/accesibilidad/reporte-auditoria-accesibilidad-wcag.md y evidencia docs/evidencias/qal-001-accessibility-verification-and-audit.md. Commit de feature: de47065.
- **L3 (CM-QAL-002 Completado):** Protocolo reproducible de medición de rendimiento (Spec S2 / RNF-PERF-01 a RNF-PERF-07 / HU-QA-07). N=50 muestras por criterio con warmup y monotonic clock. Regla anti-muestreo trivial (N<30 rechazado). 100% de criterios en PASS con p95 muy por debajo de los SLAs. Suite tests/performance/performance-benchmark.spec.ts (10/10 pruebas pasadas), script ejecutable tests/performance/run-benchmark.ts, reporte docs/rendimiento/protocolo-y-reporte-rendimiento-p95.md y evidencia docs/evidencias/qal-002-reproducible-performance-and-p95-metrics.md. Commit de feature: a208063.
- **L4 (CM-QAL-003 Completado):** Verificación de conexión lenta, reintentos y resiliencia (Spec S3 / RNF-PERF-08 / RNF-USE-06 / RNF-USE-07). Preservación de confirmados ante caídas en lote, protección de borradores contra descarte, prevención de doble clic con botones deshabilitados, idempotencia de pases QR (PREVIEW_ALREADY_CONSUMED) y supresión absoluta de stack traces en cliente. Suite apps/web/src/app/resilience-network.spec.tsx (5/5 pasadas, 125/125 en apps/web), evidencia docs/evidencias/qal-003-slow-connection-and-retries.md. Commit de feature: c93f503.
- **L5 (CM-QAL-004 Completado):** Verificación multidispositivo y matriz de compatibilidad de navegadores (Spec S4 / RNF-USE-05 / RNF-COMP-01 / RNF-COMP-02 / RNF-COMP-03). Comprobación de ausencia de desbordamiento horizontal en viewports móvil (360px), tablet (768px) y escritorio (1280px) en rutas web reales existentes. Declaración transparente y honesta de limitaciones (vistas interactivas de cuestionario, chat de simulador y escaneo QR por cámara carecen de páginas web dedicadas en apps/web y residen en backend). Verificación de uso web estándar sin dependencias de software adicional. Suite apps/web/src/app/responsive-devices.spec.tsx (8/8 pruebas pasadas), matriz docs/dispositivos/matriz-compatibilidad-movil-navegadores.md y evidencia docs/evidencias/qal-004-mobile-devices-and-browser-matrix.md. Commit de feature: 8adb819.
- **L6 (CM-QAL-005 Completado):** Auditoría integral de seguridad y privacidad (Spec S5 / HU-QA-04 / RNF-SEC-01 / RNF-SEC-03 / RNF-SEC-04 / RNF-SEC-07 / RNF-SEC-08 / RNF-SEC-09 / RNF-SEC-10 / RNF-SEC-11 / RNF-SEC-12). Cero fallos críticos abiertos; verificación de controles RBAC, cookies SameSite=Strict/HttpOnly/Secure, Anti-IDOR (404/403 en cruce de estudiantes), salvaguarda de privacidad clínica (administradores TI bloqueados de evaluaciones), bloqueo estricto de carga de archivos (415), límite de payload 100 KB anti-DoS, criptografía QR AES-256-GCM con detección de manipulación y sin PII en token, ausencia de .env en Git, supresión absoluta de stack traces al cliente y sanitización de errores de BD/LLM. Declaración explícita de honestidad técnica certificando que la auditoría no constituye un pentest profesional externo. Suite apps/api/test/security-audit.api.spec.ts (25/25 pruebas pasadas en 2.38s), reporte docs/seguridad/reporte-auditoria-seguridad-y-privacidad.md y evidencia docs/evidencias/qal-005-integrated-security-and-privacy-audit.md. Commit de feature: 981a9c7.
