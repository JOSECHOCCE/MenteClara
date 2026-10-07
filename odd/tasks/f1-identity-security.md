# Feature: F1 — Identidad, Consentimientos y Seguridad Transversal

- **Documento:** `odd/tasks/f1-identity-security.md`
- **Topic Engram:** `odd/f1-identity-security/tasks`
- **Bloque:** F1 (CM-SEC-001 a CM-SEC-007, CM-IDN-001 a CM-IDN-013)
- **Modo TDD:** ON para contratos, políticas de autorización y guards de backend
- **Estado global:** EN_CURSO

---

## 1. Contexto y Objetivo

El objetivo del bloque F1 es implementar la capa integral de seguridad transversal, modelo de identidad institucional, autenticación con sesiones server-side, control de accesos basado en roles (RBAC), control estricto de propiedad (Ownership), consentimiento informado ético versionado y mecanismos de revocabilidad/privacidad del estudiante de la UNSCH.

Principios rectores:

1. **Denegación por defecto:** Toda ruta requiere autenticación explícita salvo que esté rotulada como pública.
2. **Aislamiento absoluto entre estudiantes:** El Estudiante A jamás puede consultar, inferir ni mutar información del Estudiante B (prevención radical de IDOR).
3. **Aislamiento clínico:** El Administrador (`ADMIN`) no clínico no tiene acceso a respuestas de cuestionarios (PHQ-9/GAD-7) ni notas personales del estudiante.
4. **Consentimiento previo obligatorio:** Las autoevaluaciones, el copiloto LLM y el pase QR exigen consentimiento informado vigente y aceptado.
5. **Prioridad ética de crisis:** El agotamiento de cuotas de LLM o el rate limiting jamás bloquean el acceso al protocolo de crisis ni a los teléfonos de emergencia (Línea 113, psicología presencial).

---

## 2. Restricciones y Contratos

1. **Sin tokens JWT en localStorage:** La autenticación se maneja con cookies seguras (`HttpOnly`, `Secure`, `SameSite=Strict/Lax`) e invalidación inmediata en el servidor (tabla `sessions`).
2. **Contraseñas seguras:** Hashing unidireccional y robusto (Argon2id o Bcrypt) con salt único.
3. **Cero PII en logs:** Prohibido registrar contraseñas, tokens de sesión o respuestas íntimas en archivos de log o consola.
4. **Auditoría inmutable:** Modificaciones de roles, suspensiones de cuenta y eventos de acceso se registran en `audit_events`.

---

## 3. Plan de Tareas y Estado

### A. Seguridad Transversal

- [x] **CM-SEC-001**: Definir permisos y ownership centrales
  - _Dependencias_: CM-FND-005, CM-FND-007
  - _Superficies_: `packages/contracts/`, `apps/api/src/common/security/`, `apps/api/test/`
  - _Criterios_: Matriz endpoint/rol/propiedad y guards con denegación por defecto; prohibición de admin en fichas clínicas; pruebas de IDOR y cuenta suspendida.
  - _Evidencia_: [`docs/evidencias/sec-001-permissions-ownership.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-001-permissions-ownership.md)
- [x] **CM-SEC-002**: Proteger cookies, CORS y CSRF de escrituras
  - _Dependencias_: CM-SEC-001
  - _Superficies_: `packages/contracts/`, `apps/api/src/common/security/`, `apps/api/test/`
  - _Criterios_: Cookies de sesión `HttpOnly` y `SameSite=Strict`; CORS con credenciales y lista blanca; CSRF estricto por doble token para mutaciones (POST/PUT/PATCH/DELETE).
  - _Evidencia_: [`docs/evidencias/sec-002-cookies-cors-csrf.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-002-cookies-cors-csrf.md)
- [x] **CM-SEC-003**: Normalizar validación, errores y límites de tamaño
  - _Dependencias_: CM-FND-007, CM-SEC-001
  - _Superficies_: `packages/contracts/`, `apps/api/src/common/validation/`, `apps/api/src/common/filters/`, `apps/api/test/`
  - _Criterios_: DTOs con lista blanca estricta (forbidNonWhitelisted); filtro global de excepciones con redacción de SQL, prompts y credenciales sin stacks; bloqueo de cargas de archivos (415) y límites de payload (100KB).
  - _Evidencia_: [`docs/evidencias/sec-003-validation-errors-limits.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-003-validation-errors-limits.md)
- [x] **CM-SEC-004**: Crear auditoría append-only y logs redactados
  - _Dependencias_: CM-FND-005, CM-FND-006, CM-SEC-001
  - _Superficies_: `packages/contracts/`, `apps/api/src/common/audit/`, `apps/api/test/`
  - _Criterios_: Registro inmutable de eventos críticos en `audit_events` (bloqueo de update/delete con `AuditImmutabilityError`); anonimización de IP (`ipHash`); logs estructurados JSON con `requestId` y redacción de contraseñas/secretos.
  - _Evidencia_: [`docs/evidencias/sec-004-audit-logging.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-004-audit-logging.md)
- [x] **CM-SEC-005**: Implementar idempotencia transaccional
  - _Dependencias_: CM-SEC-001, CM-SEC-003, CM-FND-005
  - _Superficies_: `packages/contracts/`, `apps/api/src/common/idempotency/`, `prisma/`, `apps/api/test/`
  - _Criterios_: Clave acotada por actor/operación; persistencia en `idempotency_records` con TTL 24h demo; hashing determinista de payload (SHA-256); conflicto 409 ante payload mismatch u operación en proceso; revalidación ética de revocación antes de replay sensible (410 Gone).
  - _Evidencia_: [`docs/evidencias/sec-005-transactional-idempotency.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-005-transactional-idempotency.md)
- [x] **CM-SEC-006**: Configurar rate limits sin bloquear ayuda por cuota LLM
  - _Dependencias_: CM-SEC-003, CM-SEC-004
  - _Superficies_: `packages/contracts/`, `apps/api/src/common/rate-limit/`, `apps/api/test/`
  - _Criterios_: Límites configurables por bucket (login, reset, QR, LLM, general); respuestas genéricas anti-enumeración de cuentas; alternativas psicoeducativas estáticas al agotar cuota LLM sin bloquear otros módulos; prioridad ética absoluta de crisis: señales de riesgo vital derivan a 422 CRISIS_ROUTED aun con cuota agotada.
  - _Evidencia_: [`docs/evidencias/sec-006-rate-limiting-ethical-crisis.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-006-rate-limiting-ethical-crisis.md)
- [x] **CM-SEC-007**: Sanitizar renderizado y aplicar encabezados web
  - _Dependencias_: CM-FND-011, CM-SEC-003
  - _Superficies_: `packages/contracts/`, `packages/ui/`, `apps/api/`, `apps/web/`
  - _Criterios_: Sanitización de HTML/Markdown contra XSS (`RNF-SEC-07/CA-02`); componentes UI seguros (`SafeHtml`, `SafeMarkdown`); encabezados web estrictos (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, HSTS en producción); directivas anti-caché para proteger datos clínicos y de usuario.
  - _Evidencia_: [`docs/evidencias/sec-007-web-headers-sanitization.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-007-web-headers-sanitization.md)

### B. Identidad, Cuentas y Autenticación

- [x] **CM-IDN-001**: Crear modelo y contratos de identidad
  - _Dependencias_: CM-FND-005, CM-SEC-001, CM-SEC-003, CM-SEC-004
  - _Superficies_: `packages/contracts/`, `prisma/`, `apps/api/src/identity/`, `scripts/seeders/`, `apps/api/test/`
  - _Criterios_: Modelos `User`, `Role`, `UserRoleAssignment`, `Session` en Prisma y migración SQL; contratos de dominio de normalización (`normalizeEmail`), validación sintáctica (`isValidEmail`), rol inicial forzado (`DEFAULT_REGISTRATION_ROLE = STUDENT`) y sanitización estricta sin secretos (`sanitizeUserDto`); captura de colisión de unicidad de correo (409 `USER_ALREADY_EXISTS`); seeder modular de identidad sintética (`identitySeeder`).
  - _Evidencia_: [`docs/evidencias/idn-001-identity-model-contracts.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-001-identity-model-contracts.md)
- [x] **CM-IDN-002**: Implementar registro con hash de contraseña
  - _Dependencias_: CM-IDN-001, CM-SEC-003
  - _Superficies_: `packages/contracts/`, `apps/api/src/identity/`, `apps/api/test/`
  - _Criterios_: Derivación de contraseñas con `scrypt` y sal aleatoria independiente de 16 bytes (`RNF-SEC-02/CA-01`, `RF-AUTH-01/CA-04`); verificación en tiempo constante con `timingSafeEqual`; validación de política de longitud (8-128 chars); endpoint público `POST /auth/register` con lista blanca estricta Zod y sanitización; rol inmutable `STUDENT`; auditoría inmutable de `USER_REGISTERED`.
  - _Evidencia_: [`docs/evidencias/idn-002-registration-password-hashing.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-002-registration-password-hashing.md)
- [x] **CM-IDN-003**: Implementar sesiones y login/logout
  - _Dependencias_: CM-IDN-002, CM-SEC-002, CM-SEC-004
  - _Superficies_: `packages/contracts/`, `apps/api/src/identity/`, `apps/api/src/common/security/`, `apps/api/src/app.module.ts`, `apps/api/test/`
  - _Criterios_: Hash SHA-256 de token de sesión en BD (`token_hash`); cookie HttpOnly, SameSite=Strict (`cm_session`); middleware de autenticación por sesión (`SessionAuthMiddleware`) que hidrata `req.user`; login genérico (`POST /auth/login`) con HTTP 401 ante credenciales inválidas; logout (`POST /auth/logout`) con invalidación en BD (`is_valid=false`) y limpieza de cookie; rechazo de sesión expirada o revocada y cuenta suspendida (403); auditoría append-only de `AUTH_LOGIN`, `AUTH_LOGIN_FAILED`, `AUTH_LOGOUT`.
  - _Evidencia_: [`docs/evidencias/idn-003-sessions-login-logout.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-003-sessions-login-logout.md)
- [x] **CM-IDN-004**: Construir pantallas de acceso y dashboard por rol
  - _Dependencias_: CM-IDN-003, CM-SEC-002, CM-SEC-007
  - _Superficies_: `apps/web/`, `packages/ui/`, `apps/web/src/app/login/`, `apps/web/src/app/register/`, `apps/web/src/app/dashboard/`
  - _Criterios_: Pantalla de login accesible (`/login`) con formulario, estado de carga, manejo de credenciales erróneas genérico (401) y cuenta suspendida (403); pantalla de registro accesible (`/register`) con validación de contraseña (8-128 chars), confirmación y captura de cuenta duplicada (409); dashboards especializados por rol (`/dashboard/student`, `/dashboard/psychologist`, `/dashboard/admin`) con separación estricta de funciones y aislamiento clínico en administrador (`RNF-SEC-01`); redirección post-login por rol; cierre de sesión accesible con limpieza de estado; cumplimiento WCAG 2.1 AA (ARIA, contraste, estados de foco).
  - _Evidencia_: [`docs/evidencias/idn-004-auth-screens-dashboards.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-004-auth-screens-dashboards.md)
- [x] **CM-IDN-005**: Implementar gestión de roles y estados con autorización
  - _Dependencias_: CM-IDN-001, CM-IDN-003, CM-SEC-001, CM-SEC-004
  - _Superficies_: `packages/contracts/`, `apps/api/src/identity/`, `apps/api/test/`
  - _Criterios_: Endpoints administrativos protegidos (`/admin/users`, `/admin/users/:id/role`, `/admin/users/:id/status`) restringidos con `RolesGuard([UserRole.ADMIN])`; denegación a `STUDENT` (403); actualización de roles con auditoría inmutable (`AuditAction.ROLE_ASSIGNED`); modificación de estados (`ACTIVE`, `SUSPENDED`, `DEACTIVATED`) con revocación inmediata de todas las sesiones activas del usuario (`SessionService.invalidateAllUserSessions`); protección contra auto-suspensión y auto-degradación del último administrador; aislamiento de datos clínicos en la vista administrativa (`RNF-SEC-01 / RF-ADMIN-01/CA-01`).
  - _Evidencia_: [`docs/evidencias/idn-005-roles-states-authorization.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-005-roles-states-authorization.md)
- [x] **CM-IDN-006**: Conectar correo capturado de demo
  - _Dependencias_: CM-FND-006
  - _Superficies_: `packages/contracts/`, `apps/api/src/identity/email/`, `apps/api/test/`
  - _Criterios_: Puerto de correo (`EmailPort`) y adaptador local capturado en memoria (`CapturedEmailAdapter`); plantillas mínimas de restablecimiento de contraseña (`renderPasswordResetEmailTemplate`) sin datos de salud mental (`RNF-SEC-01`); garantía contra fuga de tokens en logs (`RNF-SEC-04`, `RNF-AUD-01`); respuestas públicas genéricas sin revelar existencia de cuentas (`RF-AUTH-04/CA-01`); controlador demo de inspección (`GET /demo/emails`, `GET /demo/emails/latest`).
  - _Evidencia_: [`docs/evidencias/idn-006-demo-email-capturer.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-006-demo-email-capturer.md)
- [x] **CM-IDN-007**: Implementar recuperación y confirmación de contraseña (commit 50b45c2)
  - _Dependencias_: CM-IDN-006, CM-SEC-004, CM-SEC-006
  - _Superficies_: `packages/contracts/`, `prisma/`, `apps/api/src/identity/`, `apps/api/test/`
  - _Criterios_: Modelo `PasswordResetToken` con hash SHA-256 (`tokenHash`), un solo uso (`consumedAt`) y expiración a 15 minutos; respuestas genéricas anti-enumeración (`RF-AUTH-04/CA-01`); confirmación atómica con hash scrypt e invalidación inmediata de todas las sesiones activas (`RF-AUTH-04/CA-03`, `RNF-SEC-03`); auditoría append-only de `PASSWORD_RESET_REQUESTED` y `PASSWORD_RESET_COMPLETED`.
  - _Evidencia_: [`docs/evidencias/idn-007-password-reset-recovery.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-007-password-reset-recovery.md)
- [x] **CM-IDN-008**: Construir recuperación en navegador (commit c481053)
  - _Dependencias_: CM-IDN-007, CM-IDN-004, CM-SEC-007
  - _Superficies_: `apps/web/src/app/forgot-password/`, `apps/web/src/app/reset-password/`, `apps/web/src/app/recuperar-password/`, `apps/web/src/lib/api-client.ts`, `apps/web/src/app/login/`
  - _Criterios_: Protocolo Google Stitch (ADR-003, Serene Andean Haven, pantalla `7f151ec28ab34f789e2d6eca4189fd59`); desacoplamiento en rutas Next.js App Router (`/forgot-password`, `/reset-password?token=...`); respuesta uniforme anti-enumeración (`RF-AUTH-04/CA-01`); boundary `<Suspense>`; detección accesible de token caducado o ausente con enlace a nueva solicitud (`HU-AUTH-03/CA-02`); validación de política de contraseñas de `@campusmente/contracts`; accesibilidad WCAG 2.1 AA (`aria-live`, foco visible, navegación por teclado); y banner ético institucional de crisis (Línea 113 opción 5).
  - _Evidencia_: [`docs/evidencias/idn-008-browser-recovery.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-008-browser-recovery.md)

> [!NOTE]
> **Roadmap Visual de Frontend (ADR-003):** El usuario generará prompts avanzados y detallados con un modelo LLM de mayor capacidad para Google Stitch para elevar la calidad visual de las pantallas de autenticación y acceso (Login, Registro, Dashboards de `CM-IDN-004` y Recuperación de `CM-IDN-008`), sustituyendo la estética genérica por un diseño moderno de nivel de industria, manteniendo intacta la lógica de contratos, seguridad, accesibilidad y cobertura de pruebas.

### C. Consentimiento Informado y Privacidad

- [x] **CM-IDN-009**: Versionar textos y aceptaciones de consentimiento
  - _Dependencias_: CM-IDN-003, CM-FND-012
  - _Superficies_: `packages/contracts/`, `prisma/`, `scripts/seeders/`, `apps/api/src/identity/`, `apps/api/test/`
  - _Criterios_: Modelar propósitos canónicos (`GENERAL_PRIVACY`, `LLM_LIMITS`, `QR_SHARING`); modelos `ConsentVersion` y `UserConsent` con migración SQL; textos demo explícitos en catálogo v1.0; endpoints `GET /consents/current`, `GET /consents/me` y `POST /consents/accept`; cálculo de resumen con exigencia de re-aceptación ante cambios materiales; idempotencia estricta donde duplicados preservan la fecha histórica original (`acceptedAt`); y auditoría inmutable de `CONSENT_ACCEPTED`.
  - _Evidencia_: [`docs/evidencias/idn-009-versioned-consents.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-009-versioned-consents.md)
- [x] **CM-IDN-010**: Aplicar guards y pantallas de consentimiento
  - _Dependencias_: CM-IDN-009, CM-IDN-004
  - _Superficies_: `apps/api/src/common/security/`, `apps/api/test/`, `apps/web/src/app/consent/`, `apps/web/src/lib/`
  - _Criterios_: Decorador `@RequireConsent` y `ConsentGuard` que verifica consentimientos vigentes y responde HTTP 422 `CONSENT_REQUIRED` ante omisiones; pantalla `/consent` bajo Google Stitch (*Serene Andean Haven*, Deep Andean Teal `#0D6E6E`); casillas deseleccionadas por defecto (`RNF-PRI-10/CA-01`); no compartición de conversaciones de IA por defecto (`RNF-PRI-10/CA-03`); banner prominente de emergencia y no sustitución clínica con marcación a la Línea 113 opción 5 (`RNF-EXP-03/CA-01`, `RF-LLM-01/CA-02`); separación estricta entre sesión y consentimiento permitiendo explorar recursos abiertos; cliente `consentsApi`; y cobertura WCAG 2.1 AA.
  - _Evidencia_: [`docs/evidencias/idn-010-consent-guards-screens.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-010-consent-guards-screens.md)
- [x] **CM-IDN-011**: Revocar consentimiento y cascadas de acceso
  - _Dependencias_: CM-IDN-009, CM-SEC-005
  - _Superficies_: `packages/contracts/`, `apps/api/src/identity/`, `apps/web/src/lib/`, `apps/api/test/`
  - _Criterios_: Endpoint `POST /consents/revoke` informando claramente las funciones deshabilitadas (`RF-AUTH-07/CA-01`); cascada que revoca pases QR activos e inaccesibles (`RF-AUTH-07/CA-02`); auditoría append-only `CONSENT_REVOKED` (`RF-AUTH-07/CA-03`); bloqueo inmediato de acceso en `ConsentGuard` (422 `CONSENT_REQUIRED`); y política DEC-P03 (bloquea nuevos tratamientos sin destruir custodia histórica previa).
  - _Evidencia_: [`docs/evidencias/idn-011-consent-revocation-cascades.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-011-consent-revocation-cascades.md)
- [x] **CM-IDN-012**: Implementar solicitud de desactivación y eliminación demo
  - _Dependencias_: CM-IDN-005, CM-IDN-011
  - _Superficies_: `packages/contracts/`, `prisma/`, `apps/api/src/identity/`, `apps/web/src/lib/`, `apps/api/test/`
  - _Criterios_: Endpoints `POST /auth/me/deactivation` y `POST /auth/me/deletion-requests`; confirmación explícita requerida (`RF-AUTH-08/CA-01`); cuenta desactivada deniega login posterior con 403 e invalida sesiones activas (`RF-AUTH-08/CA-02`); informe de datos retenidos bajo secreto profesional vs purgados (`RF-AUTH-08/CA-03`, `DEC-P03`); solicitud de borrado rastreable en `deletion_requests` (`RNF-PRI-05/CA-02`); y auditoría inmutable append-only `ACCOUNT_DEACTIVATED` y `ACCOUNT_DELETION_REQUESTED`.
  - _Evidencia_: [`docs/evidencias/idn-012-deactivation-deletion-requests.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-012-deactivation-deletion-requests.md)
- [x] **CM-IDN-013**: Construir gestión propia de privacidad y cuenta
  - _Dependencias_: CM-IDN-010, CM-IDN-011, CM-IDN-012
  - _Superficies_: `apps/web/src/app/privacidad/`, `apps/web/src/app/privacy/`
  - _Criterios_: Pantalla de gestión generada obligatoriamente en Google Stitch (`b3327c6de45a496089a91554deb084d6`, ADR-003); visualización de consentimientos activos y revocación interactiva con advertencias de funciones deshabilitadas (`RF-AUTH-07/CA-01, CA-02`); política DEC-P03 de secreto profesional (Ley N° 30947); desactivación de cuenta temporal con cierre de sesión (`RF-AUTH-08/CA-01, CA-02`); solicitud de purga de datos protegida con confirmación tipográfica "ELIMINAR" (`RF-AUTH-08/CA-03`, `RNF-PRI-05/CA-02`); revisión previa ante decisiones sensibles (`RNF-USE-04/CA-01`); y canal de urgencias a la Línea 113 opción 5.
  - _Evidencia_: [`docs/evidencias/idn-013-privacy-account-management.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-013-privacy-account-management.md)

---

## 4. Registro de Evidencias

- [`docs/evidencias/sec-001-permissions-ownership.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-001-permissions-ownership.md) — Matriz de permisos centrales, denegación por defecto, Anti-IDOR (404) y aislamiento clínico de ADMIN. Total pruebas: 119 (+27 nuevas).
- [`docs/evidencias/sec-002-cookies-cors-csrf.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-002-cookies-cors-csrf.md) — Cookies de sesión HttpOnly y SameSite=Strict, CORS institucional con credentials y protección Anti-CSRF por doble submit. Total pruebas: 146 (+27 nuevas).
- [`docs/evidencias/sec-003-validation-errors-limits.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-003-validation-errors-limits.md) — DTOs con lista blanca estricta (forbidNonWhitelisted), filtro global de excepciones sin fugas ni stacks, bloqueo de cargas multipart (415) y límites de payload. Total pruebas: 179 (+33 nuevas).
- [`docs/evidencias/sec-004-audit-logging.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-004-audit-logging.md) — Auditoría append-only inmutable (`audit_events`), logs estructurados JSON con `requestId`, redacción de PII y anonimización de IP (`ipHash`). Total pruebas: 195 (+16 nuevas).
- [`docs/evidencias/sec-005-transactional-idempotency.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-005-transactional-idempotency.md) — Idempotencia transaccional (`idempotency_records`), hashing SHA-256 de payload, detección de conflicto 409, TTL 24h demo y revalidación de revocación antes de replay sensible. Total pruebas: 225 (+30 nuevas).
- [`docs/evidencias/sec-006-rate-limiting-ethical-crisis.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-006-rate-limiting-ethical-crisis.md) — Rate limiting configurable por bucket, respuestas genéricas anti-enumeración de cuentas, contingencia psicoeducativa y prioridad ética de crisis (422 CRISIS_ROUTED) aun ante cuota agotada. Total pruebas: 244 (+19 nuevas).
- [`docs/evidencias/sec-007-web-headers-sanitization.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/sec-007-web-headers-sanitization.md) — Sanitización de renderizado contra XSS (`SafeHtml`, `SafeMarkdown`), encabezados de seguridad web (CSP, Anti-framing DENY, nosniff, Referrer-Policy, HSTS) y directivas anti-caché en API. Total pruebas: 266 (+22 nuevas).
- [`docs/evidencias/idn-001-identity-model-contracts.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-001-identity-model-contracts.md) — Modelo relacional de identidad y sesiones en PostgreSQL/Prisma, contratos de dominio puros (normalización, rol inicial forzado STUDENT, sanitización sin secretos) y captura de colisiones 409 USER_ALREADY_EXISTS. Total pruebas: 279 (+13 nuevas).
- [`docs/evidencias/idn-002-registration-password-hashing.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-002-registration-password-hashing.md) — Derivación criptográfica de contraseñas con scrypt y sal aleatoria independiente, endpoint público POST /auth/register con lista blanca estricta Zod y verificación con timingSafeEqual. Total pruebas: 295 (+16 nuevas).
- [`docs/evidencias/idn-003-sessions-login-logout.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-003-sessions-login-logout.md) — Sesiones de autenticación con hash SHA-256 persistente, cookies HttpOnly SameSite=Strict, middleware de resolución de identidad, login con respuesta genérica anti-enumeración y revocación en logout. Total pruebas: 313 (+18 nuevas).
- [`docs/evidencias/idn-004-auth-screens-dashboards.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-004-auth-screens-dashboards.md) — Pantallas de acceso accesible (login y registro) en Next.js, dashboards especializados por rol (STUDENT con crisis 113, PSYCHOLOGIST con confidencialidad médica y ADMIN con aislamiento clínico RNF-SEC-01) y cliente HTTP con cookies HttpOnly. Total pruebas: 335 (+22 nuevas).
- [`docs/evidencias/idn-005-roles-states-authorization.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-005-roles-states-authorization.md) — Gestión administrativa de roles y estados, invalidación inmediata de sesiones activas en suspensión/desactivación, salvaguardas anti auto-suspensión del único administrador, aislamiento clínico garantizado y auditoría append-only. Total pruebas: 348 (+13 nuevas).
- [`docs/evidencias/idn-006-demo-email-capturer.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-006-demo-email-capturer.md) — Puerto de correo (EmailPort), adaptador local capturado en memoria (CapturedEmailAdapter), plantilla de reset sin datos de salud y sin fuga de tokens en logs. Total pruebas: 361 (+13 nuevas).
- [`docs/evidencias/idn-007-password-reset-recovery.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-007-password-reset-recovery.md) — Recuperación y confirmación de contraseña con tokens opacos seguros, hash SHA-256 en BD, anti-enumeración, vigencia de 15 min, invalidación de sesiones previas y auditoría append-only. Total pruebas: 380 (+17 nuevas).
- [`docs/evidencias/idn-008-browser-recovery.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-008-browser-recovery.md) — Pantallas de recuperación y restablecimiento de contraseña en Next.js App Router según Google Stitch (ADR-003), respuestas anti-enumeración, token caducado, WCAG 2.1 AA y soporte ético de crisis 113. Total pruebas: 394 (+14 nuevas en web).
- [`docs/evidencias/idn-009-versioned-consents.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-009-versioned-consents.md) — Consentimiento informado versionado (GENERAL_PRIVACY, LLM_LIMITS, QR_SHARING), modelos relacionales en PostgreSQL/Prisma, catálogo canónico demo, endpoints /consents, idempotencia histórica y auditoría append-only CONSENT_ACCEPTED. Total pruebas: 415 (+21 nuevas).
- [`docs/evidencias/idn-010-consent-guards-screens.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-010-consent-guards-screens.md) — Decorador `@RequireConsent` y `ConsentGuard` (HTTP 422 CONSENT_REQUIRED), pantalla de consentimiento en Next.js bajo Google Stitch (Serene Andean Haven), casillas deseleccionadas por defecto (RNF-PRI-10), banner ético de crisis 113 y separación de sesión. Total pruebas: 441 (+26 nuevas).
- [`docs/evidencias/idn-011-consent-revocation-cascades.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-011-consent-revocation-cascades.md) — Endpoint `POST /consents/revoke`, información de funciones deshabilitadas (RF-AUTH-07/CA-01), cascada de revocación de pases QR (RF-AUTH-07/CA-02), auditoría append-only CONSENT_REVOKED y QR_PASS_REVOKED (RF-AUTH-07/CA-03), y política DEC-P03.
- [`docs/evidencias/idn-012-deactivation-deletion-requests.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-012-deactivation-deletion-requests.md) — Endpoints `POST /auth/me/deactivation` y `POST /auth/me/deletion-requests`, confirmación explícita (RF-AUTH-08/CA-01), denegación de login e invalidación de sesiones (RF-AUTH-08/CA-02), aviso de retención médica vs purga (RF-AUTH-08/CA-03), y solicitudes rastreables (RNF-PRI-05/CA-02).
- [`docs/evidencias/idn-013-privacy-account-management.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/evidencias/idn-013-privacy-account-management.md) — Portal institucional de gestión de privacidad y cuenta del estudiante bajo Google Stitch (Serene Andean Haven), revocación interactiva, confirmación de desactivación y solicitud de purga ARCO. Total pruebas web: 50 (+4 nuevas).



