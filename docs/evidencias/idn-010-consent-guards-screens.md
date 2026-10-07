# Evidencia de Implementación: CM-IDN-010 - Aplicar Guards y Pantallas de Consentimiento

## 1. Identificación de la Tarea

- **Código:** `CM-IDN-010`
- **Título:** Aplicar guards y pantallas de consentimiento
- **Sub-bloque:** C. Consentimiento Informado y Privacidad
- **Objetivo:** Implementar el control de acceso backend mediante el decorador `@RequireConsent` y el guard `ConsentGuard` (devolviendo HTTP 422 `CONSENT_REQUIRED` ante falta de consentimiento vigente), e implementar la pantalla y flujo de consentimiento informado en `apps/web` siguiendo estrictamente el protocolo Google Stitch (ADR-003, *Serene Andean Haven*), accesibilidad universal WCAG 2.1 AA, casillas deseleccionadas por defecto (`RNF-PRI-10/CA-01`), separación estricta entre sesión de usuario y consentimiento, y advertencia ética visible de derivación a la Línea 113 opción 5.
- **Fecha:** 2026-10-06
- **Rama:** `feature/f1-identity-security`

---

## 2. Protocolo de Diseño Google Stitch (ADR-003)

En cumplimiento de la regla de workspace [`.agents/rules/frontend-stitch.md`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/.agents/rules/frontend-stitch.md):

1. **Paso 1: Especificación y Generación en Stitch MCP:**
   - Proyecto Stitch ID: `projects/2886005569843446495` (*CampusMente - Orientación Psicológica UNSCH*).
   - Design System: `Serene Andean Haven` (`assets/6cb0a54db0a94f74a80ecad6158d85ea`).
   - Herramienta MCP: `generate_screen_from_text` con modelo `GEMINI_3_5_FLASH_LITE`.
   - Sesión Stitch generada: `sessionId: 9883316285902856704`.
   - Componentes generados por Stitch:
     1. Banner de emergencia médica y crisis con enlace directo a la **Línea 113 opción 5 (MINSA)**.
     2. Tres tarjetas de consentimiento independientes con casillas deseleccionadas por defecto (`RNF-PRI-10/CA-01`).
     3. Botón principal *"Aceptar seleccionados y continuar"* y enlace secundario *"Explorar recursos abiertos sin consentimientos sensibles"*.
     4. `TopNavBar` institucional UNSCH y `Footer` normativo del sistema.

2. **Paso 2: Ingeniería de Software y Traducción a Next.js App Router:**
   - Implementación de la ruta accesible `/consent` en [`apps/web/src/app/consent/page.tsx`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/web/src/app/consent/page.tsx).
   - Creación de redirección de conveniencia en español `/consentimiento` -> `/consent` ([`apps/web/src/app/consentimiento/page.tsx`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/web/src/app/consentimiento/page.tsx)).
   - Conexión con cliente tipado `consentsApi` (`getCurrent`, `getMe`, `accept`) en [`apps/web/src/lib/api-client.ts`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/web/src/lib/api-client.ts).
   - Cobertura de pruebas frontend y de accesibilidad WCAG 2.1 AA en [`apps/web/src/app/consent/consent.spec.tsx`](file:///c:/Users/yaran/Documents/antigravity/CampusMentev2/apps/web/src/app/consent/consent.spec.tsx).

---

## 3. Requerimientos Funcionales y Técnicos Cumplidos

### A. Backend: Decorador `@RequireConsent` y `ConsentGuard` (`apps/api`)
1. **Decorador `@RequireConsent(...codes: ConsentCode[])`:**
   - Ubicación: `apps/api/src/common/security/decorators/require-consent.decorator.ts`.
   - Permite anotar clases o métodos controladores con uno o varios propósitos requeridos (`GENERAL_PRIVACY`, `LLM_LIMITS`, `QR_SHARING`).
2. **Guard de Autorización `ConsentGuard`:**
   - Ubicación: `apps/api/src/common/security/guards/consent.guard.ts`.
   - Exime rutas públicas `@Public()`.
   - Pasa sin objeción si el endpoint no requiere consentimientos (`recursos abiertos`).
   - Si no hay sesión autenticada en `req.user`, deniega con 401 `UNAUTHENTICATED`.
   - Consulta `ConsentService.getUserConsentSummary(user.id)` y evalúa si todos los códigos requeridos están aceptados en su versión vigente.
   - Si falta algún consentimiento requerido, lanza `HttpException` canónica con status HTTP 422 (`UNPROCESSABLE_ENTITY`) y código canónico `ApiErrorCode.CONSENT_REQUIRED` (con metadatos `data.requiredConsents` indicando los códigos faltantes).
   - Registrado como `APP_GUARD` en `AppModule` para inspección declarativa en todo el pipeline de NestJS.

### B. Frontend: Pantalla de Consentimiento y Salvaguarda Ética (`apps/web`)
1. **Privacidad por Diseño y por Defecto (RNF-PRI-10/CA-01):**
   - Todos los campos y casillas de consentimiento inician **deseleccionados por defecto** (`false`), garantizando que la aceptación requiera una acción afirmativa voluntaria del estudiante.
2. **Límites Éticos y Salvaguarda de Crisis (RNF-EXP-03/CA-01, RF-LLM-01/CA-02):**
   - Banner destacado y visible en el encabezado indicando que CampusMente es orientación preventiva y **no sustituye la atención médica de urgencias, psicoterapia presencial ni diagnóstico psiquiátrico**.
   - Enlace y botón accesible para marcación directa de emergencia a la **Línea 113 opción 5 (MINSA Perú)** disponible 24/7.
3. **Límites del Asistente Virtual / Copiloto de IA (RF-LLM-01/CA-01, RNF-PRI-10/CA-03):**
   - Cláusula explícita de que el asistente no prescribe medicamentos ni diagnostica.
   - Garantía de que las conversaciones privadas **no se comparten con docentes ni psicólogos por defecto**.
4. **Separación Estricta entre Sesión y Consentimiento (RF-AUTH-06, HU-AUTH-04/CA-03):**
   - El estudiante autenticado no queda bloqueado: puede optar por no aceptar consentimientos sensibles y hacer clic en el enlace *"Continuar a recursos abiertos sin aceptar"* para acceder a recursos psicoeducativos no sensibles (biblioteca, guías de respiración).
5. **Accesibilidad Universal (WCAG 2.1 AA):**
   - Controles interactivos con etiquetas `<label htmlFor="...">`, hit-boxes de 44px, estados `focus-visible:ring-2`, alertas accesibles con `role="alert"` y regiones dinámicas con `aria-live="polite"`.

---

## 4. Cobertura de Pruebas Automatizadas

Se aplicó TDD estricto (`RED -> GREEN -> REFACTOR`), verificando unitariamente y mediante pruebas de integración HTTP:

1. **`ConsentGuard` Unit Tests (`apps/api/src/common/security/guards/consent.guard.spec.ts`):** 7 pruebas pasando (rutas públicas, rutas sin consentimiento, 401 si no hay usuario, 200 con consentimiento aceptado, 422 `CONSENT_REQUIRED` si falta consentimiento, múltiples requerimientos).
2. **`ConsentGuard` API Integration Tests (`apps/api/test/consent-guard.api.spec.ts`):** 8 pruebas pasando (acceso a recursos abiertos, denegación 422 en `/evaluation` sin `GENERAL_PRIVACY`, denegación 422 en `/copilot` sin `LLM_LIMITS`, habilitación inmediata tras `POST /consents/accept`, exigencia de re-aceptación ante versión actualizada v2.0).
3. **`ApiClient` Unit Tests (`apps/web/src/lib/api-client.spec.ts`):** 10 pruebas pasando (+3 pruebas para `consentsApi.getCurrent`, `getMe`, `accept`).
4. **`ConsentPage` Frontend Tests (`apps/web/src/app/consent/consent.spec.tsx`):** 7 pruebas pasando (renderizado institucional, banner 113, casillas deseleccionadas por defecto, validación sin selección, selección individual y submit, marcar todos los pendientes, persistencia visual con badge "✓ Aceptado", enlace a recursos abiertos).

### Métricas Canónicas de la Suite de Pruebas:
- **Total de pruebas en el monorepo:** 441 pruebas (+26 nuevas respecto a CM-IDN-009)
- **Pruebas pasando:** 429 pruebas
- **Pruebas omitidas (skipped):** 12 pruebas (pruebas con Docker PostgreSQL deshabilitado en entorno local de pruebas unitarias)
- **Pruebas fallidas:** 0 fallos
- **Verificación de tipos (TypeScript):** 0 errores (`pnpm run typecheck` en los 5 paquetes)
- **Calidad de código (ESLint):** 0 errores, 0 advertencias (`pnpm run lint`)
