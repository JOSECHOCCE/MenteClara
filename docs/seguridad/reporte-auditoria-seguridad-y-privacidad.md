# Reporte de Auditoría de Seguridad Integrada y Privacidad — CM-QAL-005

Fecha de auditoría: 2026-11-04  
Entorno: Local / CI Monorepo CampusMente v2  
Estado general: **CONFORME — CERO FALLOS CRÍTICOS ABIERTOS**  
Especificación asociada: **Spec S5** (*"Ningún fallo crítico abierto; reporte por control con evidencia real, sin declarar prueba de penetración profesional"*).  
Normas y fuentes cubiertas: `HU-QA-04`, `RNF-SEC-01`, `RNF-SEC-03`, `RNF-SEC-04`, `RNF-SEC-07`, `RNF-SEC-08`, `RNF-SEC-09`, `RNF-SEC-10`, `RNF-SEC-11`, `RNF-SEC-12`.

---

## ⚠️ Declaración de Alcance y Honestidad Técnica (Spec S5)

> [!IMPORTANT]
> El presente documento constituye un **reporte de auditoría interna de controles de seguridad, arquitectura y privacidad**, respaldado por análisis estático, escaneo de secretos, análisis de dependencias y una suite automatizada de pruebas negativas y de penetración lógica (`apps/api/test/security-audit.api.spec.ts`).
> 
> **Declaración explícita:** Este reporte **NO declara ni sustituye una prueba de penetración profesional (penetration testing / pentest externo)** realizada por un equipo de seguridad ofensiva independiente o auditoría de caja negra de terceros.

---

## 1. Resumen Ejecutivo de Controles

| ID Control | Dominio | Requisitos | Estado | Evidencia Principal |
|---|---|---|:---:|---|
| **CTL-01** | Transporte Seguro, Cookies y Cabeceras Web | `RNF-SEC-01`, `RNF-SEC-12` | **CONFORME** | `buildSessionCookieOptions`, `buildSecurityHeaders` (X-Frame-Options: DENY, HSTS, CSP) |
| **CTL-02** | Control de Acceso RBAC y Estados | `RNF-SEC-03`, `HU-QA-04/CA-01` | **CONFORME** | `RolesGuard`, 401 en anónimos, 403 en estudiantes a rutas admin/psicólogo, bloqueo cuentas suspendidas |
| **CTL-03** | Privacidad Clínica de Evaluaciones | `RNF-SEC-03/CA-02`, `HU-QA-04/CA-02` | **CONFORME** | `ClinicalPrivacyGuard` y `AssessmentService` bloquean a administradores TI el acceso a evaluaciones |
| **CTL-04** | Anti-IDOR y Propiedad de Recursos | `RNF-SEC-04`, `HU-QA-04/CA-01` | **CONFORME** | `OwnershipGuard` y comprobaciones de servicio ocultan o deniegan acceso entre estudiantes A y B |
| **CTL-05** | Validación, DoS y Bloqueo de Cargas | `RNF-SEC-07`, `RNF-PERF-09` | **CONFORME** | `BlockFileUploadsGuard` (415 en multipart/octets), límite body 100 KB, escapeHtml contra XSS |
| **CTL-06** | Criptografía QR y Protección Clínica | `RNF-SEC-08` | **CONFORME** | Token opaco 32B base64url sin PII, AES-256-GCM con tag auth, SHA-256 con `timingSafeEqual` |
| **CTL-07** | Aislamiento de Secretos y Control Git | `RNF-SEC-09` | **CONFORME** | `git ls-files` libre de `.env`, reglas en `.gitignore`, `scan:secrets` validado en CI |
| **CTL-08** | Sanitización de Errores y Cero Leaks | `RNF-SEC-10` | **CONFORME** | `GlobalExceptionFilter` suprime 100% de stack traces al cliente, enmascara SQL y credenciales |
| **CTL-09** | Auditoría Continua de Dependencias | `RNF-SEC-11` | **CONFORME** | `audit:deps` 0 avisos en runtime, inventario de riesgos mitigados en build |

---

## 2. Detalle de Controles Verificados

### Control 1: Transporte Seguro, Cookies y Cabeceras HTTP (`RNF-SEC-01`, `RNF-SEC-12`)
- **Cookies de Sesión:** Generadas mediante `buildSessionCookieOptions()`. En producción exigen `httpOnly: true` (inmune a lectura JS), `secure: true` (exclusivo HTTPS) y `sameSite: "strict"` (máximo aislamiento cross-site).
- **Cookies CSRF:** Operan mediante patrón de doble token (`sameSite: "strict"`, `secure: true`), requiriendo que la cabecera `X-CSRF-Token` coincida con la cookie asignada.
- **Cabeceras de Seguridad Web:**
  - `X-Frame-Options: DENY`: Impide que la interfaz sea embebida en iframes ajenos (mitigación total de clickjacking conforme a `RNF-SEC-12/CA-02`).
  - `X-Content-Type-Options: nosniff`: Bloquea inferencia de tipos MIME.
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`: Fuerza HTTPS estricto por 1 año en producción.
  - `Content-Security-Policy`: Restringe orígenes a `'self'` con políticas estrictas de scripts y estilos.
  - `Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0`: Aplicado en todos los endpoints clínicos y sensibles (`RNF-SEC-07`, `RNF-PRI-01`) para impedir almacenamiento en proxies o cachés locales.

### Control 2: Control de Acceso RBAC y Estados de Cuenta (`RNF-SEC-03`, `HU-QA-04`)
- **Denegación por Defecto:** Toda ruta sin el decorador `@Public()` exige identidad JWT válida; peticiones anónimas reciben `401 Unauthorized`.
- **Aislamiento Estricto de Roles:**
  - Un estudiante autenticado (`UserRole.STUDENT`) es inmediatamente rechazado con `403 Forbidden` al intentar invocar rutas de rol psicólogo (`UserRole.PSYCHOLOGIST`) o administrador (`UserRole.ADMIN`).
  - Cuentas con estado `SUSPENDED`, `DEACTIVATED` o `PENDING_VERIFICATION` son bloqueadas a nivel de guardia central (`RolesGuard`) antes de alcanzar la lógica de negocio.

### Control 3: Salvaguarda de Privacidad Clínica (`RNF-SEC-03/CA-02`, `HU-QA-04/CA-02`)
- **Principio de Mínimo Privilegio Clínico:** Los administradores de TI tienen acceso a métricas agregadas anonimizadas, pero tienen **terminantemente prohibido** el acceso a evaluaciones psicométricas individuales, fichas de preparación, notas o respuestas clínicas.
- **Implementación Multicapa:**
  - Guardia de privacidad: `ClinicalPrivacyGuard` intercepta peticiones a recursos clínicos marcados con `@ClinicalResource()` y lanza `ForbiddenException: CLINICAL_PRIVACY_VIOLATION`.
  - Capa de servicio: `AssessmentService.getAssessmentResults` valida explícitamente `if (user.roles?.includes(UserRole.ADMIN)) throw new ForbiddenException(...)`.

### Control 4: Anti-IDOR y Propiedad de Recursos (`RNF-SEC-04`, `HU-QA-04/CA-01`)
- **Validación de Identidad y Propiedad:**
  - `OwnershipGuard` compara el parámetro del recurso (`studentId`, `userId`, `id`) contra la identidad del token (`req.user.id`).
  - Si un estudiante intenta consultar o modificar un recurso perteneciente a otro estudiante, el sistema responde `404 Not Found` (cuando `hideExistence: true`) para no delatar la existencia de registros privados de terceros, o `403 Forbidden` si se explicita.
  - En la capa de servicios (`AssessmentService.getDraftById`, `AssessmentService.getAssessmentResults`, `QrPassService.getPass`), se verifica que `record.userId === user.id`.

### Control 5: Validación de Cargas, Límite DoS y Anti-XSS (`RNF-SEC-07`, `RNF-PERF-09`)
- **Bloqueo Terminante de Subida de Archivos (`RNF-SEC-07/CA-04`):** `BlockFileUploadsGuard` intercepta y rechaza inmediatamente con `415 Unsupported Media Type` (`code: FILE_UPLOAD_BLOCKED`) cualquier petición con `multipart/form-data`, `application/octet-stream` o binarios.
- **Límite de Carga Útil Anti-DoS (`RNF-PERF-09`):** El parser de Express en `main.ts` impone un límite estricto de `102400` bytes (100 KB exactos); peticiones sobredimensionadas son truncadas con `413 Payload Too Large`.
- **Protección Anti-XSS:** Todas las entradas de usuario se sanean mediante `escapeHtml` en el backend (escapando `<`, `>`, `"`, `'`, `/`) y en el frontend mediante el modelo de enlace seguro de React (JSX no interpreta HTML arbitrario).

### Control 6: Criptografía y Seguridad de Pases QR (`RNF-SEC-08`)
- **Entropía y Opacidad:** `generateQrToken()` genera 32 bytes de entropía criptográfica (`crypto.randomBytes(32)`), codificados en base64url (43 caracteres). El token no almacena ningún dato de identificación (PII), puntaje clínico ni estado de salud en texto plano.
- **Cifrado Simétrico Autenticado (AES-256-GCM):**
  - La clave de cifrado de 32 bytes se almacena en variables protegidas del servidor (`QR_ENCRYPTION_KEY`).
  - La manipulación del texto cifrado o del tag de autenticación (16 bytes) provoca fallo inmediato de descifrado, impidiendo ataques de alteración de tokens.
- **Protección contra Ataques de Temporización (Timing Attacks):** La verificación de hash en búsquedas indexadas utiliza `crypto.timingSafeEqual` sobre buffers SHA-256.
- **Exclusividad Profesional:** Únicamente usuarios con rol `UserRole.PSYCHOLOGIST` pueden consultar pases QR válidos y consentidos.

### Control 7: Aislamiento de Secretos y Configuración (`RNF-SEC-09`)
- **Inspección de Repositorio:** `git ls-files` confirmó que ningún archivo `.env` o `.env.local` con credenciales reales está rastreado en el repositorio Git (únicamente plantillas `.env.example`).
- **Configuración `.gitignore`:** Exclusiones explícitas para `.env`, `.env.local`, `.env.*.local`.
- **Escáner Continuo:** Script ejecutable `pnpm run scan:secrets` verifica en cada commit de CI la inexistencia de cadenas secretas en código fuente o empaquetados estáticos de Next.js.

### Control 8: Supresión de Stack Traces y Sanitización de Errores (`RNF-SEC-10`)
- **Filtro Global Canónico:** `GlobalExceptionFilter` intercepta cualquier fallo no controlado:
  - Excepciones de base de datos (Prisma): Se normalizan a mensajes canónicos sin revelar consultas SQL, nombres de tablas ni credenciales.
  - Excepciones de LLM (Gemini): Se normalizan a `503 Service Unavailable` sin exponer API keys, system prompts ni detalles de infraestructura.
  - Payload devuelto al cliente: Utiliza `createApiErrorPayload()`; **cero presencia** del campo `stack`, `sql` o rutas del sistema de archivos.
  - Redacción en Logs: `redactSensitiveData` enmascara automáticamente tokens JWT, credenciales y correos electrónicos en los registros del servidor.

### Control 9: Auditoría de Dependencias (`RNF-SEC-11`)
- **Resultado de `pnpm run audit:deps`:** Cero vulnerabilidades activas en paquetes de tiempo de ejecución de la API y Frontend.
- **Riesgos Aceptados/Mitigados:** Documentados en [`docs/seguridad/auditoria-dependencias.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/docs/seguridad/auditoria-dependencias.md) (herramientas de tiempo de compilación y CLI aisladas).

---

## 3. Conclusión de la Auditoría

CampusMente v2 satisface plenamente los requisitos no funcionales de seguridad y privacidad establecidos para la Fase 1:
1. **Cero fallos críticos o de alta severidad abiertos.**
2. **Arquitectura multicapa de control de acceso y privacidad clínica en vigor.**
3. **Criptografía robusta conforme a estándares OWASP y NIST.**
4. **Verificación automatizada continua integrada en el pipeline de pruebas.**
